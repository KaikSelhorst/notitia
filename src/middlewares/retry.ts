import type { Middleware } from '../types'

declare module '../types' {
  interface Meta {
    retryAttempt?: number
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
