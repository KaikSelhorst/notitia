import type { Middleware } from '../types'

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
