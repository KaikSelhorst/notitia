import { TimeoutError } from '../errors'
import type { Middleware } from '../types'

declare module '../types' {
  interface Meta {
    signal?: AbortSignal
  }
}

export function timeout(ms: number): Middleware {
  if (ms <= 0 || !Number.isFinite(ms)) throw new Error('timeout: ms must be a finite positive number')

  return async (ctx, next) => {
    const controller = new AbortController()
    ctx.meta.signal = controller.signal

    let timer: ReturnType<typeof setTimeout> | undefined

    await Promise.race([
      next().finally(() => clearTimeout(timer)),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          const error = new TimeoutError(ms)
          controller.abort(error)
          reject(error)
        }, ms)
      }),
    ])
  }
}
