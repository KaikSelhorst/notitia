import { TimeoutError } from '../errors'
import type { Middleware } from '../types'

declare module '../types' {
  interface Meta {
    signal?: AbortSignal
  }
}

export function timeout(ms: number): Middleware {
  return async (ctx, next) => {
    const controller = new AbortController()
    ctx.meta.signal = controller.signal

    let timer: ReturnType<typeof setTimeout> | undefined

    await Promise.race([
      next().finally(() => clearTimeout(timer)),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          controller.abort(new TimeoutError(ms))
          reject(new TimeoutError(ms))
        }, ms)
      }),
    ])
  }
}
