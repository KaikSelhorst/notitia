import { RateLimitError } from '../errors'
import type { Context, Middleware } from '../types'

export interface RateLimitOptions {
  limit: number
  windowMs: number
  key?: (ctx: Context) => string
}

interface RateLimitEntry {
  count: number
  resetAt: number
}

export function rateLimit(options: RateLimitOptions): Middleware {
  const store = new Map<string, RateLimitEntry>()

  const cleanup = setInterval(() => {
    const now = Date.now()
    for (const [key, entry] of store) {
      if (now > entry.resetAt) store.delete(key)
    }
  }, options.windowMs)

  cleanup.unref()

  return async (ctx, next) => {
    const key = options.key ? options.key(ctx) : defaultKey(ctx)
    const now = Date.now()
    const entry = store.get(key)

    if (!entry || now > entry.resetAt) {
      store.set(key, { count: 1, resetAt: now + options.windowMs })
      return await next()
    }

    if (entry.count >= options.limit) {
      throw new RateLimitError(key)
    }

    entry.count++
    await next()
  }
}

function defaultKey(ctx: Context): string {
  const { notification: n } = ctx
  const to = Array.isArray(n.to) ? n.to[0] : n.to
  return `${n.type}:${to ?? 'unknown'}`
}
