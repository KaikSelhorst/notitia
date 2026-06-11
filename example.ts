import { Notitia, logger, retry, timeout } from '.'
import type { Adapter, Context, EmailNotification, SmsNotification } from '.'

class SendgridAdapter implements Adapter<EmailNotification> {
  async send(ctx: Context<EmailNotification>) {
    console.log('Sending via Sendgrid:', ctx.notification.to)
  }
}

class TwilioAdapter implements Adapter<SmsNotification> {
  async send(ctx: Context<SmsNotification>) {
    console.log('Sending via Twilio:', ctx.notification.to)
  }
}

const notitia = new Notitia()
  .use(logger())
  .use(timeout(5_000))
  .use(retry({ attempts: 3, baseDelay: 200 }))
  .register('email', new SendgridAdapter())
  .register('sms', new TwilioAdapter())

await notitia.send({ type: 'email', to: 'a@b.com', subject: 'Hello', body: 'World' })
await notitia.send({ type: 'sms', to: '+5511999999999', message: 'Oi' })
