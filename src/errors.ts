export class NotitiaError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'NotitiaError'
  }
}

export class AdapterNotFoundError extends NotitiaError {
  readonly type: string
  constructor(type: string) {
    super(`No adapter registered for "${type}"`)
    this.name = 'AdapterNotFoundError'
    this.type = type
  }
}

export class RateLimitError extends NotitiaError {
  readonly key: string
  constructor(key: string) {
    super(`Rate limit exceeded for "${key}"`)
    this.name = 'RateLimitError'
    this.key = key
  }
}

export class TimeoutError extends NotitiaError {
  readonly ms: number
  constructor(ms: number) {
    super(`Timed out after ${ms}ms`)
    this.name = 'TimeoutError'
    this.ms = ms
  }
}
