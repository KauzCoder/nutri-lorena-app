/** Campos do pagamento do Mercado Pago que a API usa. */
export type Payment = {
  id: number | string
  status: string
  external_reference?: string | null
  transaction_amount: number
  currency_id: string
  date_created?: string
}

export type Outcome = { status: 'approved' | 'refunded' | 'pending' | 'rejected' | 'cancelled'; payment: Payment }

const cents = (value: number) => Math.round(value * 100)

/** O pagamento aprovado cobre o pedido? (moeda e valor conferidos contra o que foi gravado) */
export const coversOrder = (payment: Payment, amount: number) => payment.currency_id === 'BRL' && cents(payment.transaction_amount) >= cents(amount)

/**
 * Um pedido pode ter várias tentativas de pagamento. Resume todas em um resultado:
 * aprovado vence tudo; depois reembolso, depois pendente; senão vale a tentativa mais recente.
 */
export function summarizePayments(payments: Payment[], amount: number): Outcome | null {
  const recent = [...payments].sort((a, b) => (b.date_created ?? '').localeCompare(a.date_created ?? ''))
  const find = (...statuses: string[]) => recent.find((p) => statuses.includes(p.status))

  const approved = recent.find((p) => p.status === 'approved' && coversOrder(p, amount))
  if (approved) return { status: 'approved', payment: approved }
  const refunded = find('refunded', 'charged_back')
  if (refunded) return { status: 'refunded', payment: refunded }
  const pending = find('pending', 'in_process', 'authorized', 'in_mediation')
  if (pending) return { status: 'pending', payment: pending }
  const last = recent.find((p) => p.status === 'rejected' || p.status === 'cancelled')
  return last ? { status: last.status as 'rejected' | 'cancelled', payment: last } : null
}
