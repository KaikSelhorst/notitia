import type { Middleware, Notification } from '../types'

export interface QueueDriver {
  enqueue(notification: Notification): Promise<void>
}

export function queue(driver: QueueDriver): Middleware {
  return async (ctx, _next) => {
    await driver.enqueue(ctx.notification)
  }
}

export class InMemoryQueue implements QueueDriver {
  private items: Notification[] = []

  async enqueue(notification: Notification): Promise<void> {
    this.items.push(notification)
  }

  async drain(handler: (notification: Notification) => Promise<void>): Promise<void> {
    while (this.items.length) {
      const item = this.items[0]!
      await handler(item)
      this.items.shift()
    }
  }

  get size(): number {
    return this.items.length
  }
}
