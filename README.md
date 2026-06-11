# notitia

A lightweight notification library with a middleware pipeline. Send emails, SMS, and more through a composable chain of middlewares — logging, retry, timeout, rate limiting, queuing, and custom adapters.

## Install

```bash
bun install
```

## Usage

```ts
import { Notitia, logger, retry, timeout } from '.'
import type { Adapter, Context, EmailNotification } from '.'

class SendgridAdapter implements Adapter<EmailNotification> {
  async send(ctx: Context<EmailNotification>) {
    // call Sendgrid API
  }
}

const notitia = new Notitia()
  .use(logger())
  .use(timeout(5_000))
  .use(retry({ attempts: 3, baseDelay: 200 }))
  .register('email', new SendgridAdapter())

await notitia.send({ type: 'email', to: 'a@b.com', subject: 'Hello', body: 'World' })
```

## Pipeline

Middlewares run in order, wrapping each other like an onion. Each one calls `next()` to pass control downstream and can act before and after the adapter sends.

```
logger → timeout → retry → adapter.send()
                          ← retry ← timeout ← logger
```

Order matters: placing `timeout` before `retry` means the timeout applies to all attempts combined. Swapping them gives each attempt its own timeout.

## Built-in Middlewares

| Middleware | Description |
|---|---|
| `logger()` | Logs type, status, and elapsed time |
| `timeout(ms)` | Rejects if the pipeline takes longer than `ms` |
| `retry({ attempts, baseDelay? })` | Retries on failure with exponential backoff |
| `rateLimit({ limit, windowMs })` | Limits notifications per recipient per time window |
| `queue(driver)` | Pushes to a queue instead of sending immediately |
| `dryRun()` | Intercepts the pipeline and logs without sending |

## `fanOut`

Dispatch multiple notifications in parallel, each running through its own pipeline. Requires at least one notification.

```ts
await notitia.fanOut(
  { type: 'email', to: 'a@b.com', subject: 'Hello', body: 'World' },
  { type: 'sms', to: '+5511999999999', message: 'Hello' }
)
```

If one or more fail, a `FanOutError` is thrown with the full context of each failure:

```ts
import { FanOutError } from '.'

try {
  await notitia.fanOut(email, sms)
} catch (err) {
  if (err instanceof FanOutError) {
    for (const { notification, reason } of err.failures) {
      console.error(`Failed to send ${notification.type}:`, reason)
    }
  }
}
```

## `fork`

Create a new `Notitia` instance that inherits the parent's middleware stack but starts with no adapters:

```ts
const base = new Notitia()
  .use(logger())
  .use(retry({ attempts: 3 }))

const emailNotitia = base.fork().register('email', new SendgridAdapter())
const smsNotitia   = base.fork().register('sms', new TwilioAdapter())
```

## `rateLimit`

Limits how many notifications can be sent to the same recipient within a time window. Default key is `type:to`.

```ts
notitia.use(rateLimit({ limit: 3, windowMs: 60_000 }))

// custom key
notitia.use(rateLimit({
  limit: 5,
  windowMs: 60_000,
  key: (ctx) => ctx.notification.type,
}))

// cap the in-memory store to avoid unbounded growth (default: 10_000)
notitia.use(rateLimit({ limit: 3, windowMs: 60_000, maxKeys: 5_000 }))
```

When `maxKeys` is reached, the oldest entry is evicted (FIFO) to make room for the new key.

## `queue` + `InMemoryQueue`

The `queue` middleware is the producer — it pushes to a store and does not call the adapter. A separate worker drains the queue when ready.

```ts
import { InMemoryQueue, queue, Notitia } from '.'

const q = new InMemoryQueue()

// producer: receives requests and enqueues them
const producer = new Notitia()
  .use(logger())
  .use(queue(q))

// worker: processes the queue (background job, cron, etc.)
const worker = new Notitia()
  .use(retry({ attempts: 3, baseDelay: 500 }))
  .register('email', new SendgridAdapter())

await producer.send({ type: 'email', to: 'a@b.com', subject: 'Hello', body: 'World' })

// drain queue
await q.drain(n => worker.send(n))
```

There are two contracts:

- `QueueDriver` — only `enqueue`. Use for drivers that have their own consumer (BullMQ `Worker`, SQS, etc.)
- `DrainableQueue extends QueueDriver` — adds `drain`. Use when you control both producer and consumer (`InMemoryQueue`, Redis list).

Swap `InMemoryQueue` for any driver that fits your infrastructure.

### Using with BullMQ

```bash
bun add bullmq
```

```ts
import { Queue, Worker } from 'bullmq'
import { Notitia, queue, retry } from 'notitia'
import type { QueueDriver, Notification } from 'notitia'

const connection = { host: 'localhost', port: 6379 }

class BullMQDriver implements QueueDriver {
  private bull = new Queue('notifications', { connection })

  async enqueue(notification: Notification): Promise<void> {
    await this.bull.add(notification.type, notification)
  }
}

// producer
const producer = new Notitia()
  .use(queue(new BullMQDriver()))

await producer.send({ type: 'email', to: 'a@b.com', subject: 'Hello', body: 'World' })

// worker (separate process)
const worker = new Notitia()
  .use(retry({ attempts: 3, baseDelay: 500 }))
  .register('email', new SendgridAdapter())

new Worker('notifications', async (job) => {
  await worker.send(job.data)
}, { connection })
```

### Using with Redis (Bun built-in)

No extra dependencies — Bun ships a Redis client out of the box.

```ts
import { Redis } from 'bun'
import type { QueueDriver, Notification } from 'notitia'

class RedisQueue implements QueueDriver {
  private redis = new Redis()
  private key = 'notitia:queue'

  async enqueue(notification: Notification): Promise<void> {
    await this.redis.rpush(this.key, JSON.stringify(notification))
  }

  async drain(handler: (n: Notification) => Promise<void>): Promise<void> {
    while (true) {
      const item = await this.redis.lpop(this.key)
      if (!item) break
      await handler(JSON.parse(item) as Notification)
    }
  }
}

// producer
const producer = new Notitia()
  .use(queue(new RedisQueue()))

// worker
const redisQueue = new RedisQueue()
await redisQueue.drain(n => worker.send(n))
```

## Cancellation via `AbortSignal`

The `timeout()` middleware sets `ctx.meta.signal` with an `AbortSignal`. Adapters that support cancellation should use it to stop in-flight requests when the timeout fires — preventing phantom sends when used alongside `retry`.

```ts
import type { Adapter, Context, EmailNotification } from '.'

class SendgridAdapter implements Adapter<EmailNotification> {
  async send(ctx: Context<EmailNotification>) {
    await fetch('https://api.sendgrid.com/v3/mail/send', {
      method: 'POST',
      signal: ctx.meta.signal,  // aborted if timeout fires
      body: JSON.stringify(ctx.notification),
    })
  }
}
```

If no `timeout()` middleware is present, `ctx.meta.signal` is `undefined`.

## `dryRun`

Intercepts the entire pipeline — logs the notification and never calls the adapter. Add it conditionally:

```ts
if (process.env.NODE_ENV !== 'production') {
  notitia.use(dryRun())
}
```

## `retry` with observability

Use `onRetry` to integrate with metrics or logging on each attempt:

```ts
notitia.use(retry({
  attempts: 3,
  baseDelay: 200,
  onRetry: (attempt, err) => {
    console.warn(`retry attempt ${attempt}:`, err)
    metrics.increment('notification.retry', { attempt })
  },
}))
```

## Error Handling

All errors thrown by the lib extend `NotitiaError`, so you can catch them specifically:

```ts
import { AdapterNotFoundError, RateLimitError, TimeoutError } from '.'

try {
  await notitia.send({ type: 'email', to: 'a@b.com', subject: 'Hello', body: 'World' })
} catch (err) {
  if (err instanceof RateLimitError) {
    console.warn('throttled:', err.key)
  } else if (err instanceof TimeoutError) {
    console.warn('timed out after', err.ms, 'ms')
  } else if (err instanceof AdapterNotFoundError) {
    console.error('no adapter for', err.type)
  } else {
    throw err
  }
}
```

| Class | Property | Thrown by |
|---|---|---|
| `AdapterNotFoundError` | `type: string` | `send()` |
| `RateLimitError` | `key: string` | `rateLimit()` |
| `TimeoutError` | `ms: number` | `timeout()` |
| `FanOutError` | `failures: Array<{ notification, reason }>` | `fanOut()` |

## Custom Middleware

```ts
import type { Middleware } from '.'

function myMiddleware(): Middleware {
  return async (ctx, next) => {
    // before
    await next()
    // after
  }
}
```

## Custom Adapter

```ts
import type { Adapter, Context, SmsNotification } from '.'

class TwilioAdapter implements Adapter<SmsNotification> {
  async send(ctx: Context<SmsNotification>) {
    // call Twilio API
  }
}

notitia.register('sms', new TwilioAdapter())
```

## Extending Notification Types

`NotificationMap` is an open interface — augment it to add new channels without touching the lib source:

```ts
import type { NotificationMap } from '.'

type PushNotification = {
  type: 'push'
  to: string
  title: string
  body: string
}

declare module 'notitia' {
  interface NotificationMap {
    push: PushNotification
  }
}

// now 'push' is a valid type everywhere
notitia.register('push', new FCMAdapter())
await notitia.send({ type: 'push', to: 'device-token', title: 'Hi', body: 'World' })
```

## Extending `meta`

Each middleware can declare what it writes to `ctx.meta` via module augmentation:

```ts
declare module 'notitia' {
  interface Meta {
    myMiddlewareFlag?: boolean
  }
}
```

Built-in keys written by the lib:

| Key | Middleware | Type |
|---|---|---|
| `retryAttempt` | `retry()` | `number` |

## Project Structure

```
src/
  types.ts              — core types and interfaces
  compose.ts            — pipeline engine and Pipeline type
  notitia.ts            — main class
  errors.ts             — NotitiaError, AdapterNotFoundError, RateLimitError, TimeoutError
  middlewares/
    logger.ts
    retry.ts
    timeout.ts
    rate-limit.ts
    queue.ts            — QueueDriver, DrainableQueue interfaces + queue middleware
    dry-run.ts
  queues/
    in-memory.ts        — InMemoryQueue implementation
index.ts                — public API
```
