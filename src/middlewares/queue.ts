import type { Middleware, Notification } from '../types'

export interface QueueDriver {
  enqueue(notification: Notification): Promise<void>
}

export interface DrainableQueue extends QueueDriver {
  drain(handler: (notification: Notification) => Promise<void>): Promise<void>
}

export function queue(driver: QueueDriver): Middleware {
  return async (ctx, _next) => {
    await driver.enqueue(ctx.notification)
  }
}
