import type { Context, Middleware, Next } from './types'

export type Pipeline = (ctx: Context, final: Next) => Promise<void>

export function compose(middlewares: Middleware[]): Pipeline {
  return (ctx, final) => {
    function dispatch(i: number): Promise<void> {
      const fn = middlewares[i]
      if (!fn) return final()
      return Promise.resolve(fn(ctx, () => dispatch(i + 1)))
    }
    return dispatch(0)
  }
}
