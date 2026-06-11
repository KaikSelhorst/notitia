import { compose } from './compose'
import type { Pipeline } from './compose'
import { AdapterNotFoundError, FanOutError } from './errors'
import type { Adapter, Context, Middleware, Notification } from './types'

export class Notitia {
  private middlewares: Middleware[] = []
  private adapters = new Map<Notification['type'], Adapter<any>>()
  private pipeline: Pipeline | null = null

  use(middleware: Middleware): this {
    this.middlewares.push(middleware)
    this.pipeline = null
    return this
  }

  register<T extends Notification>(type: T['type'], adapter: Adapter<T>): this {
    if (this.adapters.has(type)) {
      console.warn(`[notitia] adapter for "${type}" is being overwritten`)
    }
    this.adapters.set(type, adapter)
    return this
  }

  fork(): Notitia {
    const instance = new Notitia()
    instance.middlewares = [...this.middlewares]
    return instance
  }

  async fanOut(...notifications: [Notification, ...Notification[]]): Promise<void> {
    const results = await Promise.allSettled(notifications.map((n) => this.send(n)))

    const failures = results
      .map((result, i) => ({ result, notification: notifications[i]! }))
      .filter(({ result }) => result.status === 'rejected')
      .map(({ result, notification }) => ({
        notification,
        reason: (result as PromiseRejectedResult).reason,
      }))

    if (failures.length) throw new FanOutError(failures)
  }

  async send(notification: Notification): Promise<void> {
    this.pipeline ??= compose(this.middlewares)
    const ctx: Context = { notification, meta: {} }

    await this.pipeline(ctx, async () => {
      const adapter = this.adapters.get(notification.type)
      if (!adapter) throw new AdapterNotFoundError(notification.type)
      await adapter.send(ctx)
    })
  }
}
