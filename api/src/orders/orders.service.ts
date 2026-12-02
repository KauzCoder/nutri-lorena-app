import { BadGatewayException, ConflictException, Injectable, Logger, NotFoundException, ServiceUnavailableException } from '@nestjs/common'
import type { AuthUser } from '../auth/decorators.js'
import { runInBackground } from '../common/background.js'
import { skipTake } from '../common/pagination.js'
import { DAY, fromNow, MINUTE, SECOND } from '../common/time.js'
import { Env } from '../config/env.js'
import { isBundleAvailable, isEbookAvailable } from '../catalog/availability.js'
import { CouponsService } from '../coupons/coupons.module.js'
import { DeliveryService } from '../delivery/delivery.service.js'
import type { Order } from '../generated/prisma/client.js'
import { MercadoPagoService } from '../payments/mercado-pago.service.js'
import { summarizePayments, type Outcome, type Payment } from '../payments/payment-status.js'
import { PrismaService, type Tx } from '../prisma/prisma.module.js'
import { isAnonymizedEmail } from '../auth/privacy.js'
import type { AdminOrdersDto, AdminOrdersQuery, CheckoutInput, CheckoutResultDto, OrderSyncDto } from './orders.dto.js'

/** Aprovado ou reembolsado: consultar o pagamento de novo não muda o que a tela mostra. */
const isSettled = (order: Order) => order.approvedAt !== null
const PENDING_ORDER_REUSE_WINDOW = 60 * MINUTE

@Injectable()
export class OrdersService {
  private readonly log = new Logger(OrdersService.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly mercadoPago: MercadoPagoService,
    private readonly delivery: DeliveryService,
    private readonly env: Env,
    private readonly coupons: CouponsService,
  ) {}

  /** Cria o pedido com o preço do servidor (nunca do app) e a página de pagamento. */
  async checkout(user: AuthUser, input: CheckoutInput): Promise<CheckoutResultDto> {
    if (!this.mercadoPago.configured) throw new ServiceUnavailableException('O pagamento ainda não está disponível.')
    const outcome = await this.prisma.$transaction(async (tx) => {
      // Serializa cliques da mesma conta até a preferência idempotente estar pronta.
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${user.id}::uuid FOR UPDATE`
      const product = input.kind === 'ebook'
        ? await this.ebookProduct(tx, user.id, input.slug!)
        : await this.bundleProduct(tx, user.id)
      const productIds = [...product.ebookIds].sort()
      const couponCode = input.couponCode?.trim().toUpperCase() ?? null
      const now = new Date()
      const pendingOrders = await tx.order.findMany({
        where: {
          userId: user.id,
          kind: input.kind,
          status: 'pending',
          subtotal: product.amount,
          platform: input.platform,
          createdAt: { gte: fromNow(-PENDING_ORDER_REUSE_WINDOW) },
        },
        include: {
          items: { select: { ebookId: true } },
          couponUse: { select: { status: true, expiresAt: true } },
        },
        orderBy: { createdAt: 'desc' },
      })
      const existing = pendingOrders.find((order) => {
        const orderIds = order.items.map(({ ebookId }) => ebookId).sort()
        const sameProduct = orderIds.length === productIds.length && orderIds.every((id, index) => id === productIds[index])
        const sameCoupon = order.couponCode === couponCode
        const reservationIsActive = !couponCode || (order.couponUse?.status === 'reserved' && order.couponUse.expiresAt > now)
        return sameProduct && sameCoupon && reservationIsActive
      })
      const created = !existing
      const quote = existing
        ? null
        : couponCode
          ? await this.coupons.quote(tx, couponCode, product.amount)
          : { couponId: null, couponCode: null, subtotal: product.amount, discount: 0, amount: product.amount }
      const reservationExpiresAt = couponCode && !existing
        ? new Date(Date.now() + PENDING_ORDER_REUSE_WINDOW)
        : existing?.couponUse?.expiresAt
      const order = existing ?? await tx.order.create({
        data: {
          userId: user.id,
          kind: input.kind,
          title: product.title,
          subtotal: quote!.subtotal,
          discount: quote!.discount,
          amount: quote!.amount,
          couponId: quote!.couponId,
          couponCode: quote!.couponCode,
          environment: this.env.MP_ENVIRONMENT,
          platform: input.platform,
          items: { create: product.ebookIds.map((ebookId) => ({ ebookId })) },
        },
      })
      if (created && quote?.couponId && reservationExpiresAt) {
        await this.coupons.reserve(tx, quote.couponId, order.id, reservationExpiresAt)
      }

      try {
        const preference = await this.mercadoPago.createPreference({
          orderId: order.id,
          title: order.title,
          amount: Number(order.amount),
          email: user.email,
          expiresAt: order.couponId ? reservationExpiresAt : undefined,
        })
        if (order.preferenceId !== preference.id) {
          await tx.order.update({ where: { id: order.id }, data: { preferenceId: preference.id } })
        }
        return { url: preference.url, orderId: order.id }
      } catch (error) {
        if (created) await tx.order.update({ where: { id: order.id }, data: { status: 'cancelled' } })
        return { error, orderId: order.id }
      }
    }, { maxWait: 5 * SECOND, timeout: 15 * SECOND })
    if ('error' in outcome) {
      this.log.error(`Pedido ${outcome.orderId}: ${outcome.error instanceof Error ? outcome.error.message : outcome.error}`)
      throw new BadGatewayException('Não foi possível iniciar o pagamento. Tente novamente.')
    }
    return outcome
  }

  /** Consulta o pagamento e devolve o estado do pedido. Se o Mercado Pago falhar, vale o último estado salvo. */
  async sync(orderId: string): Promise<OrderSyncDto> {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } })
    if (!order) return { status: 'not_found' }
    const current = isSettled(order) ? order : await this.reconcile(order)
    return { status: current.status, title: current.title, kind: current.kind }
  }

  /** Webhook: o conteúdo da notificação não é confiável, então o pagamento é sempre consultado. */
  async handlePaymentNotification(paymentId: string) {
    const payment = await this.mercadoPago.getPayment(paymentId)
    const order = payment?.external_reference ? await this.findByReference(payment.external_reference) : null
    if (!payment || !order) return
    // A busca pode demorar a indexar: a consulta direta garante o dado mais recente deste pagamento
    // e de qualquer outro que ainda apareça como aprovado (pode já ter sido reembolsado).
    const others = (await this.mercadoPago.findPayments(order.id)).filter((p) => String(p.id) !== String(payment.id))
    const fresh = await Promise.all(others.map(async (p) => (p.status === 'approved' ? ((await this.mercadoPago.getPayment(String(p.id))) ?? p) : p)))
    await this.apply(order.id, [payment, ...fresh])
  }

  /** Rede de segurança para webhooks perdidos. Inclui recusados: a cliente pode tentar de novo no mesmo pedido. */
  async reconcilePending() {
    if (!this.mercadoPago.configured) return
    const orders = await this.prisma.order.findMany({
      where: { approvedAt: null, preferenceId: { not: null }, createdAt: { gt: fromNow(-4 * DAY), lt: fromNow(-2 * MINUTE) } },
      orderBy: { updatedAt: 'asc' },
      take: 50,
    })
    for (const order of orders) {
      await this.reconcile(order)
      await this.prisma.order.updateMany({ where: { id: order.id, approvedAt: null }, data: { updatedAt: new Date() } })
    }
  }

  /** Endereço do app (ou do site) para onde a cliente volta depois de pagar. */
  async returnUrl(orderId: string) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } })
    if (!order) throw new NotFoundException('Pedido não encontrado.')
    const path = `checkout/retorno?pedido=${order.id}`
    return order.platform === 'web' && this.env.WEB_URL ? `${this.env.WEB_URL}/${path}` : `${this.env.APP_SCHEME}://${path}`
  }

  async list(query: AdminOrdersQuery): Promise<AdminOrdersDto> {
    const where = query.status ? { status: query.status } : {}
    const [orders, total] = await Promise.all([
      this.prisma.order.findMany({ where, ...skipTake(query), orderBy: { createdAt: 'desc' }, include: { user: true } }),
      this.prisma.order.count({ where }),
    ])
    return {
      total,
      items: orders.map((o) => ({
        id: o.id,
        title: o.title,
        kind: o.kind,
        subtotal: Number(o.subtotal),
        discount: Number(o.discount),
        amount: Number(o.amount),
        couponCode: o.couponCode,
        status: o.status,
        environment: o.environment,
        customerName: o.user.fullName,
        customerEmail: o.user.email,
        paymentId: o.paymentId,
        approvedAt: o.approvedAt,
        createdAt: o.createdAt,
      })),
    }
  }

  private async reconcile(order: Order): Promise<Order> {
    if (!order.preferenceId || !this.mercadoPago.configured) return order
    try {
      return await this.apply(order.id, await this.mercadoPago.findPayments(order.id))
    } catch (error) {
      this.log.warn(`Pedido ${order.id}: ${error instanceof Error ? error.message : error}`)
      return order
    }
  }

  /** Aplica o resultado dos pagamentos. Pode rodar várias vezes e em paralelo: o pedido fica travado. */
  private async apply(orderId: string, payments: Payment[]): Promise<Order> {
    const result = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM orders WHERE id = ${orderId}::uuid FOR UPDATE`
      const order = await tx.order.findUniqueOrThrow({ where: { id: orderId } })
      const own = payments.filter((p) => p.external_reference === orderId)
      const outcome = summarizePayments(own, Number(order.amount))
      const released = outcome ? await this.transition(tx, order, outcome) : []
      return { order: await tx.order.findUniqueOrThrow({ where: { id: orderId } }), released, underpaid: !outcome && own.some((p) => p.status === 'approved') }
    })
    if (result.underpaid) this.log.error(`Pedido ${orderId}: pagamento aprovado com valor ou moeda diferente do pedido.`)
    // O e-mail sai depois do commit. Se falhar, a tarefa automática tenta de novo.
    for (const purchaseId of result.released) runInBackground(this.delivery.deliverAutomatically(purchaseId))
    return result.order
  }

  private async transition(tx: Tx, order: Order, { status, payment }: Outcome): Promise<string[]> {
    const paymentId = String(payment.id)
    if (status === 'refunded') {
      // Reembolso só desfaz uma aprovação do mesmo pagamento.
      if (order.status === 'cancelled' || (order.approvedAt && order.paymentId !== paymentId)) return []
      await tx.order.update({ where: { id: order.id }, data: { status: 'cancelled', paymentId, approvedAt: order.approvedAt ?? new Date() } })
      await this.revokePurchases(tx, order.id)
      return []
    }
    if (isSettled(order)) {
      // Depois de aprovado ou reembolsado, só importa outro pagamento aprovado do mesmo pedido.
      if (status !== 'approved' || order.paymentId === paymentId) return []
      if (order.status === 'approved') {
        // Guarda o pagamento que sustenta o acesso, para o reembolso dele ser reconhecido.
        await tx.order.update({ where: { id: order.id }, data: { paymentId } })
        return []
      }
      // Reembolsado e pago de novo com outro pagamento: libera abaixo.
    }
    if (status !== 'approved') {
      await tx.order.update({ where: { id: order.id }, data: { status, paymentId } })
      return []
    }
    await tx.order.update({ where: { id: order.id }, data: { status, paymentId, approvedAt: new Date() } })
    await this.coupons.approveUse(tx, order.id)
    return this.grantPurchases(tx, order)
  }

  /** Libera os e-books do pedido. Devolve as compras que precisam de envio. */
  private async grantPurchases(tx: Tx, order: Order) {
    const { email } = await tx.user.findUniqueOrThrow({ where: { id: order.userId } })
    if (isAnonymizedEmail(email)) return []
    const items = await tx.orderItem.findMany({ where: { orderId: order.id }, orderBy: { ebookId: 'asc' } })
    const released: string[] = []
    for (const { ebookId } of items) {
      const key = { userId: order.userId, ebookId }
      const created = await tx.purchase.createManyAndReturn({ data: [{ ...key, orderId: order.id, email }], skipDuplicates: true })
      if (created.length) {
        released.push(created[0].id)
        continue
      }
      // Já teve este e-book: só reativa se a compra anterior foi reembolsada.
      const restored = await tx.purchase.updateManyAndReturn({
        where: { ...key, revokedAt: { not: null } },
        data: { orderId: order.id, email, revokedAt: null, deliveryStatus: 'pending', deliveryError: null, lastSentAt: null, confirmedAt: null, lockedUntil: null, autoAttempts: 0 },
      })
      released.push(...restored.map((p) => p.id))
    }
    return released
  }

  /** Reembolso: retira o acesso, a menos que outro pedido pago da mesma cliente cubra o e-book. */
  private async revokePurchases(tx: Tx, orderId: string) {
    for (const purchase of await tx.purchase.findMany({ where: { orderId, revokedAt: null } })) {
      const other = await tx.order.findFirst({
        where: { userId: purchase.userId, status: 'approved', id: { not: orderId }, items: { some: { ebookId: purchase.ebookId } } },
      })
      await tx.purchase.update({ where: { id: purchase.id }, data: other ? { orderId: other.id } : { revokedAt: new Date() } })
    }
  }

  private async ebookProduct(tx: Tx, userId: string, slug: string) {
    const ebook = await tx.ebook.findFirst({ where: { slug, active: true } })
    if (!ebook) throw new NotFoundException('E-book não encontrado.')
    if (!isEbookAvailable(ebook)) throw new ConflictException('Este e-book ainda não está disponível para compra.')
    if ((await this.ownedIds(tx, userId)).has(ebook.id)) throw new ConflictException('Você já tem este e-book. Ele está em Minhas compras.')
    return { title: ebook.title, amount: Number(ebook.price), ebookIds: [ebook.id] }
  }

  private async bundleProduct(tx: Tx, userId: string) {
    const settings = await tx.storeSettings.findUniqueOrThrow({ where: { id: 1 } })
    const ebooks = await tx.ebook.findMany({ where: { active: true } })
    if (!settings.bundleActive || Number(settings.bundlePrice) <= 0 || ebooks.length === 0) {
      throw new NotFoundException('O kit não está disponível no momento.')
    }
    if (!isBundleAvailable(settings, ebooks)) throw new ConflictException('O kit ainda não está disponível para compra.')
    const owned = await this.ownedIds(tx, userId)
    if (ebooks.every((e) => owned.has(e.id))) throw new ConflictException('Você já tem todos os e-books do kit.')
    return { title: settings.bundleTitle, amount: Number(settings.bundlePrice), ebookIds: ebooks.map((e) => e.id) }
  }

  private async ownedIds(tx: Tx, userId: string) {
    const purchases = await tx.purchase.findMany({ where: { userId, revokedAt: null }, select: { ebookId: true } })
    return new Set(purchases.map((p) => p.ebookId))
  }

  private findByReference(reference: string) {
    return /^[0-9a-f-]{36}$/i.test(reference) ? this.prisma.order.findUnique({ where: { id: reference } }) : null
  }
}
