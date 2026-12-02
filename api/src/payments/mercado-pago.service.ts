import { Injectable, ServiceUnavailableException } from '@nestjs/common'
import { SECOND } from '../common/time.js'
import { Env } from '../config/env.js'
import type { Payment } from './payment-status.js'

export type PreferenceInput = { orderId: string; title: string; amount: number; email: string; expiresAt?: Date }
type Preference = { id: string; init_point: string; sandbox_init_point?: string }

export class MercadoPagoError extends Error {
  constructor(
    public readonly status: number,
    path: string,
  ) {
    super(`Mercado Pago respondeu ${status} em ${path}`)
  }
}

/** Cliente mínimo da API do Mercado Pago (Checkout Pro). */
@Injectable()
export class MercadoPagoService {
  constructor(private readonly env: Env) {}

  get configured() {
    return !!this.env.MP_ACCESS_TOKEN
  }

  async createPreference({ orderId, title, amount, email, expiresAt }: PreferenceInput): Promise<{ id: string; url: string }> {
    const publicHttps = this.env.PUBLIC_URL.startsWith('https://')
    const back = `${this.env.PUBLIC_URL}/checkout/return?pedido=${orderId}`
    const preference = await this.request<Preference>('POST', '/checkout/preferences', {
      idempotencyKey: orderId,
      body: {
        items: [{ id: orderId, title, quantity: 1, unit_price: amount, currency_id: 'BRL' }],
        payer: { email },
        external_reference: orderId,
        back_urls: { success: back, pending: back, failure: back },
        ...(expiresAt
          ? {
              expires: true,
              expiration_date_from: new Date().toISOString(),
              expiration_date_to: expiresAt.toISOString(),
            }
          : {}),
        // O Mercado Pago só aceita retorno automático e webhook em endereço https público.
        ...(publicHttps ? { auto_return: 'approved', notification_url: `${this.env.PUBLIC_URL}/webhooks/mercadopago` } : {}),
      },
    })
    const url = this.env.MP_ENVIRONMENT === 'test' ? (preference.sandbox_init_point ?? preference.init_point) : preference.init_point
    return { id: preference.id, url }
  }

  /** `null` = pagamento inexistente. */
  async getPayment(id: string): Promise<Payment | null> {
    try {
      return await this.request<Payment>('GET', `/v1/payments/${encodeURIComponent(id)}`)
    } catch (error) {
      if (error instanceof MercadoPagoError && error.status === 404) return null
      throw error
    }
  }

  async findPayments(orderId: string): Promise<Payment[]> {
    const query = new URLSearchParams({ external_reference: orderId, sort: 'date_created', criteria: 'desc', limit: '50' })
    return (await this.request<{ results: Payment[] }>('GET', `/v1/payments/search?${query}`)).results
  }

  private async request<T>(method: string, path: string, options: { body?: unknown; idempotencyKey?: string } = {}): Promise<T> {
    if (!this.env.MP_ACCESS_TOKEN) throw new ServiceUnavailableException('O pagamento ainda não está disponível.')
    const response = await fetch(`${this.env.MP_API_URL}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${this.env.MP_ACCESS_TOKEN}`,
        Accept: 'application/json',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.idempotencyKey ? { 'X-Idempotency-Key': options.idempotencyKey } : {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: AbortSignal.timeout(10 * SECOND),
    })
    if (!response.ok) throw new MercadoPagoError(response.status, path.split('?')[0])
    return (await response.json()) as T
  }
}
