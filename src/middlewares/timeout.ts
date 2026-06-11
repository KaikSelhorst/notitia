import { TimeoutError } from '../errors'
import type { Middleware } from '../types'

export function timeout(ms: number): Middleware {
  return async (_ctx, next) => {
    let timer: ReturnType<typeof setTimeout> | undefined
    await Promise.race([
      next().finally(() => clearTimeout(timer)),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new TimeoutError(ms)), ms)
      }),
    ])
  }
}
