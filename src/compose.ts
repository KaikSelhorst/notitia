import type { Context, Middleware, Next } from './types'

export function compose(middlewares: Middleware[]) {
  return (ctx: Context, final: Next): Promise<void> => {
    function dispatch(i: number): Promise<void> {
      const fn = middlewares[i]
      if (!fn) return final()
      return Promise.resolve(fn(ctx, () => dispatch(i + 1)))
    }
    return dispatch(0)
  }
}
