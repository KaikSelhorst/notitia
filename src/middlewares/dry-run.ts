import type { Middleware } from '../types'

export function dryRun(): Middleware {
  return async (ctx, _next) => {
    console.log(`[notitia] dry-run: ${ctx.notification.type}`, ctx.notification)
  }
}
