# notitia

A lightweight notification library with a middleware pipeline. Send emails, SMS, and more through a composable chain of middlewares — logging, retry, timeout, and custom adapters.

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
  .use(retry({ attempts: 3, delayMs: 200 }))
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
| `retry({ attempts, delayMs? })` | Retries on failure with linear backoff |

## Custom Middleware

```ts
import type { Middleware } from '.'

function dryRun(): Middleware {
  return async (ctx, next) => {
    if (ctx.meta.dryRun) return
    await next()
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

## Project Structure

```
src/
  types.ts              — core types and interfaces
  compose.ts            — pipeline engine
  notitia.ts            — main class
  middlewares/
    logger.ts
    retry.ts
    timeout.ts
index.ts                — public API
```
