import type { Middleware } from '../types'

export interface RetryOptions {
  attempts: number
  baseDelay?: number
  onRetry?: (attempt: number, error: unknown) => void
}

declare module '../types' {
  interface Meta {
    retryAttempt?: number
  }
}

export function retry(options: RetryOptions): Middleware {
  if (options.attempts < 1) throw new Error('retry: attempts must be >= 1')

  return async (ctx, next) => {
    let lastError: unknown
    for (let attempt = 1; attempt <= options.attempts; attempt++) {
      try {
        await next()
        ctx.meta.retryAttempt = undefined
        return
      } catch (err) {
        lastError = err
        if (attempt < options.attempts) {
          ctx.meta.retryAttempt = attempt
          options.onRetry?.(attempt, err)
          if (options.baseDelay) await sleep(options.baseDelay * 2 ** (attempt - 1))
        }
      }
    }
    throw lastError
  }
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms))
}
