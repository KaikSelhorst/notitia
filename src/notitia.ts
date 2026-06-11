import { compose } from './compose'
import type { Adapter, Context, Middleware, Notification } from './types'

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

  async fanOut(...notifications: Notification[]): Promise<void> {
    await Promise.all(notifications.map((n) => this.send(n)))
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
