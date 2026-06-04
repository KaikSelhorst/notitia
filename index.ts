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

export type Notification = EmailNotification | SmsNotification

export interface Adapter<T extends Notification = Notification> {
  send(notification: T): Promise<void>
}

export class Notitia {
  constructor(private adapters: Adapter[]) {}

  async send(notification: Notification): Promise<void> {
    for (const adapter of this.adapters) {
      await adapter.send(notification)
    }
  }
}
