export type EmailNotification = {
  type: 'email'
  to: string | string[]
  subject: string
  body: string
}

export type SmsNotification = {
  type: 'sms'
  to: string | string[]
  message: string
}

export interface NotificationMap {
  email: EmailNotification
  sms: SmsNotification
}

export type Notification = NotificationMap[keyof NotificationMap]

export interface Meta {
  [key: string]: unknown
}

export interface Context<T extends Notification = Notification> {
  notification: T
  meta: Meta
}

export type Next = () => Promise<void>
export type Middleware = (ctx: Context, next: Next) => Promise<void>

export interface Adapter<T extends Notification = Notification> {
  send(ctx: Context<T>): Promise<void>
}
