import type { Middleware } from '../types'

export function logger(): Middleware {
  return async (ctx, next) => {
    const start = performance.now()
    console.log(`[notitia] → ${ctx.notification.type}`)
    try {
      await next()
      console.log(`[notitia] ✓ ${ctx.notification.type} (${(performance.now() - start).toFixed(2)}ms)`)
    } catch (err) {
      console.error(`[notitia] ✗ ${ctx.notification.type} (${(performance.now() - start).toFixed(2)}ms)`, err)
      throw err
    }
  }
}
