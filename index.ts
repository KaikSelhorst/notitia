interface EmailConfig {
  title: string
}

interface SmsConfig {
  title: string
}

export class Email {
  constructor(public config: EmailConfig) {}
}

export class Sms {
  constructor(public config: SmsConfig) {}
}
