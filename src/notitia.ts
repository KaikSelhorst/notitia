import { compose } from './compose'
import type { Pipeline } from './compose'
import { AdapterNotFoundError } from './errors'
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
    this.adapters.set(type, adapter)
    return this
  }

  async fanOut(...notifications: [Notification, ...Notification[]]): Promise<void> {
    const results = await Promise.allSettled(notifications.map((n) => this.send(n)))

    const errors = results
      .filter((r): r is PromiseRejectedResult => r.status === 'rejected')
      .map((r) => r.reason)

    if (errors.length) throw new AggregateError(errors, `${errors.length} notification(s) failed`)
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
