import type { DrainableQueue } from '../middlewares/queue'
import type { Notification } from '../types'

export class InMemoryQueue implements DrainableQueue {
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
