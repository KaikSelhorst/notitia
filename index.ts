export type EmailNotification = {
  type: 'email'
  to: string | string[]
  subject: string
  body: string
}

export type SmsNotification = {
  type: 'sms'
  to: string | string[]
  message: string
}

export type Notification = EmailNotification | SmsNotification

export interface Context<T extends Notification = Notification> {
  notification: T
  meta: Record<string, unknown>
}

export type Next = () => Promise<void>
export type Middleware = (ctx: Context, next: Next) => Promise<void>

export interface Adapter<T extends Notification = Notification> {
  send(ctx: Context<T>): Promise<void>
}

function compose(middlewares: Middleware[]) {
  return (ctx: Context, final: Next): Promise<void> => {
    function dispatch(i: number): Promise<void> {
      const fn = middlewares[i]
      if (!fn) return final()
      return Promise.resolve(fn(ctx, () => dispatch(i + 1)))
    }
    return dispatch(0)
  }
}

export class Notitia {
  private middlewares: Middleware[] = []
  private adapters = new Map<Notification['type'], Adapter>()

  use(middleware: Middleware): this {
    this.middlewares.push(middleware)
    return this
  }

  register<T extends Notification>(type: T['type'], adapter: Adapter<T>): this {
    this.adapters.set(type, adapter as Adapter)
    return this
  }

  async send(notification: Notification): Promise<void> {
    const ctx: Context = { notification, meta: {} }
    const pipeline = compose(this.middlewares)

    await pipeline(ctx, async () => {
      const adapter = this.adapters.get(notification.type)
      if (!adapter) throw new Error(`No adapter registered for "${notification.type}"`)
      await adapter.send(ctx)
    })
  }
}

export function logger(): Middleware {
  return async (ctx, next) => {
    const start = Date.now()
    console.log(`[notitia] → ${ctx.notification.type}`)
    try {
      await next()
      console.log(`[notitia] ✓ ${ctx.notification.type} (${Date.now() - start}ms)`)
    } catch (err) {
      console.error(`[notitia] ✗ ${ctx.notification.type} (${Date.now() - start}ms)`, err)
      throw err
    }
  }
}

export function timeout(ms: number): Middleware {
  return async (ctx, next) => {
    let timer: ReturnType<typeof setTimeout>
    await Promise.race([
      next().finally(() => clearTimeout(timer)),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`Timed out after ${ms}ms`)), ms)
      }),
    ])
  }
}

export function retry(options: { attempts: number; delayMs?: number }): Middleware {
  return async (ctx, next) => {
    let lastError: unknown
    for (let attempt = 1; attempt <= options.attempts; attempt++) {
      try {
        await next()
        return
      } catch (err) {
        lastError = err
        if (attempt < options.attempts) {
          ctx.meta.retryAttempt = attempt
          if (options.delayMs) await sleep(options.delayMs * attempt)
        }
      }
    }
    throw lastError
  }
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms))
}
