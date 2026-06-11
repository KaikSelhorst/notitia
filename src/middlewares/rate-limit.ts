import { RateLimitError } from '../errors'
import type { Context, Middleware } from '../types'

export interface RateLimitOptions {
  limit: number
  windowMs: number
  key?: (ctx: Context) => string
  maxKeys?: number
}

interface RateLimitEntry {
  count: number
  resetAt: number
}

export function rateLimit(options: RateLimitOptions): Middleware {
  if (options.limit < 1) throw new Error('rateLimit: limit must be >= 1')
  if (options.windowMs <= 0) throw new Error('rateLimit: windowMs must be > 0')

  const store = new Map<string, RateLimitEntry>()
  const maxKeys = options.maxKeys ?? 10_000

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
      if (store.size >= maxKeys) {
        const oldest = store.keys().next().value
        if (oldest !== undefined) store.delete(oldest)
      }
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
