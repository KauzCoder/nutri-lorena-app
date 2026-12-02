import { Controller, Get, Global, Header, Injectable, Logger, Module, NotFoundException } from '@nestjs/common'
import { ApiExcludeController } from '@nestjs/swagger'
import nodemailer, { type Transporter } from 'nodemailer'
import { Public } from '../auth/decorators.js'
import { emailHtml, escapeHtml, htmlPage } from '../common/html.js'
import { SECOND } from '../common/time.js'
import { Env } from '../config/env.js'

export type Mail = { to: string; subject: string; paragraphs: string[]; button?: { label: string; url: string } }

/** Quantos e-mails a caixa de desenvolvimento guarda (os mais recentes). */
const DEV_OUTBOX_SIZE = 30

/**
 * Envio pela API do Resend (RESEND_API_KEY) ou por SMTP. Sem nenhum dos dois em desenvolvimento,
 * o e-mail aparece no log e na página /dev/emails, que pode ser aberta no celular para tocar nos
 * links (confirmação, nova senha, download).
 */
@Injectable()
export class MailService {
  private readonly log = new Logger(MailService.name)
  private readonly transport: Transporter | null
  /** Só é usada sem SMTP (desenvolvimento). Fica em memória: some ao reiniciar a API. */
  readonly devOutbox: (Mail & { sentAt: Date })[] = []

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

  /** A caixa de desenvolvimento está ligada? (nunca em produção, onde o SMTP é obrigatório) */
  get devOutboxEnabled() {
    return !this.transport && !this.env.RESEND_API_KEY && this.env.NODE_ENV !== 'production'
  }

  async send(mail: Mail) {
    const { to, subject, paragraphs, button } = mail
    const text = [...paragraphs, ...(button ? [`${button.label}: ${button.url}`] : [])].join('\n\n')
    if (this.env.RESEND_API_KEY) {
      await this.sendWithResend(this.env.RESEND_API_KEY, { to, subject, text, html: emailHtml(paragraphs, button) })
      return
    }
    if (this.transport) {
      await this.transport.sendMail({ from: this.env.MAIL_FROM, to, subject, text, html: emailHtml(paragraphs, button) })
      return
    }
    // A validação do ambiente garante que isto nunca acontece em produção (o link é um segredo).
    this.devOutbox.push({ ...mail, sentAt: new Date() })
    if (this.devOutbox.length > DEV_OUTBOX_SIZE) this.devOutbox.shift()
    this.log.log(`[sem SMTP] Para: ${to} | ${subject}\n${text}\n(também em ${this.env.PUBLIC_URL}/dev/emails)`)
  }

  /** https://resend.com/docs/api-reference/emails/send-email. O erro nunca inclui a chave. */
  private async sendWithResend(key: string, message: { to: string; subject: string; text: string; html: string }) {
    const response = await fetch(`${this.env.RESEND_API_URL}/emails`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: this.env.MAIL_FROM, to: [message.to], subject: message.subject, text: message.text, html: message.html }),
      signal: AbortSignal.timeout(15 * SECOND),
    })
    if (!response.ok) {
      const detail = ((await response.json().catch(() => null)) as { message?: string } | null)?.message ?? ''
      throw new Error(`Resend respondeu ${response.status}${detail ? `: ${detail}` : ''}`)
    }
  }
}

/** Caixa de e-mails de desenvolvimento: abre no navegador do celular, na mesma rede da API. */
@ApiExcludeController()
@Public()
@Controller('dev/emails')
export class DevMailController {
  constructor(private readonly mail: MailService) {}

  @Get()
  @Header('Content-Type', 'text/html; charset=utf-8')
  @Header('Cache-Control', 'no-store')
  list() {
    if (!this.mail.devOutboxEnabled) throw new NotFoundException()
    const time = (d: Date) => d.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' })
    const items = [...this.mail.devOutbox]
      .reverse()
      .map(
        (m) =>
          `<section style="border-top:1px solid #d1d2c4;padding:16px 0"><p><strong>${escapeHtml(m.subject)}</strong><br>Para ${escapeHtml(m.to)} · ${escapeHtml(time(m.sentAt))}</p>${
            m.button ? `<a class="button" href="${escapeHtml(m.button.url)}">${escapeHtml(m.button.label)}</a>` : ''
          }</section>`,
      )
      .join('')
    return htmlPage(
      'E-mails de teste',
      `<p>O SMTP não está configurado, então os e-mails da API ficam aqui (somente em desenvolvimento, até reiniciar a API). Atualize a página depois de criar a conta.</p>${
        items || '<p><em>Nenhum e-mail enviado ainda.</em></p>'
      }`,
    )
  }
}

@Global()
@Module({ providers: [MailService], controllers: [DevMailController], exports: [MailService] })
export class MailModule {}
