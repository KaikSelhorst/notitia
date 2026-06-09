import type { Middleware } from '../types'

export function timeout(ms: number): Middleware {
  return async (ctx, next) => {
    let timer: ReturnType<typeof setTimeout>
    await Promise.race([
      next().finally(() => clearTimeout(timer)),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`Timed out after ${ms}ms`)), ms)
      }),
    ])
  }
}
