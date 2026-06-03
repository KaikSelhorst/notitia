interface EmailConfig {
  title: string
}

interface SmsConfig {
  title: string
}

class Email {
  constructor(config: EmailConfig) {}
}

class Sms {
  constructor(config: EmailConfig) {}
}

class SFTPAdapter {
  send(email: Email) {}
}

class Notitia {
  constructor(private adapters: Array<SFTPAdapter>) {}
  send(...constructors: Array<Email | Sms>) {
    for (const c of constructors) {
      if (c instanceof Email) {
        // this.adapters ...
      }
    }
  }
}

const email = new Email({ title: 'Hello World' })
const sms = new Sms({ title: 'Hello' })

const notification = new Notitia([new SFTPAdapter()])

notification.send(email, sms)
