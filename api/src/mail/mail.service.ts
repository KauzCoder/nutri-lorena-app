import { Global, Injectable, Logger, Module } from '@nestjs/common'
import nodemailer, { type Transporter } from 'nodemailer'
import { emailHtml } from '../common/html.js'
import { SECOND } from '../common/time.js'
import { Env } from '../config/env.js'

export type Mail = { to: string; subject: string; paragraphs: string[]; button?: { label: string; url: string } }

/** Envio por SMTP. Sem SMTP em desenvolvimento, o e-mail aparece no log. */
@Injectable()
export class MailService {
  private readonly log = new Logger(MailService.name)
  private readonly transport: Transporter | null

  constructor(private readonly env: Env) {
    this.transport = env.SMTP_HOST
      ? nodemailer.createTransport({
          host: env.SMTP_HOST,
          port: env.SMTP_PORT,
          secure: env.SMTP_SECURE,
          requireTLS: env.NODE_ENV === 'production' && !env.SMTP_SECURE,
          auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } : undefined,
          connectionTimeout: 10 * SECOND,
          greetingTimeout: 10 * SECOND,
          socketTimeout: 20 * SECOND,
        })
      : null
  }

  async send({ to, subject, paragraphs, button }: Mail) {
    const text = [...paragraphs, ...(button ? [`${button.label}: ${button.url}`] : [])].join('\n\n')
    if (this.transport) {
      await this.transport.sendMail({ from: this.env.MAIL_FROM, to, subject, text, html: emailHtml(paragraphs, button) })
      return
    }
    // A validação do ambiente garante que isto nunca acontece em produção (o link é um segredo).
    this.log.log(`[sem SMTP] Para: ${to} | ${subject}\n${text}`)
  }
}

@Global()
@Module({ providers: [MailService], exports: [MailService] })
export class MailModule {}
