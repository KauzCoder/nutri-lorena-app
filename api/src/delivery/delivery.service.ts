import { ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common'
import { randomToken, sha256 } from '../common/crypto.js'
import { skipTake } from '../common/pagination.js'
import { DAY, fromNow, MINUTE, startOfSaoPauloDay } from '../common/time.js'
import { Env } from '../config/env.js'
import type { DeliveryAttemptKind } from '../generated/prisma/client.js'
import { MailService } from '../mail/mail.service.js'
import { PrismaService } from '../prisma/prisma.module.js'
import { StorageService } from '../storage/storage.service.js'
import type { AdminPurchasesDto, AdminPurchasesQuery, ResendResultDto } from './delivery.dto.js'

/** Reenvios pedidos pela cliente, por e-book e por dia (fuso de São Paulo). */
export const MAX_RESENDS_PER_DAY = 3
const MAX_AUTO_ATTEMPTS = 6
const SEND_ERROR = 'Não foi possível enviar o e-mail agora.'

/** Entrega do PDF: e-mail com link temporário, reenvio limitado e download. */
@Injectable()
export class DeliveryService {
  private readonly log = new Logger(DeliveryService.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly storage: StorageService,
    private readonly env: Env,
  ) {}

  /** Primeiro envio e novas tentativas. A trava garante um único envio por vez; nunca lança erro. */
  async deliverAutomatically(purchaseId: string) {
    try {
      const now = new Date()
      const claimed = await this.prisma.purchase.updateManyAndReturn({
        where: {
          id: purchaseId,
          revokedAt: null,
          deliveryStatus: { in: ['pending', 'failed'] },
          autoAttempts: { lt: MAX_AUTO_ATTEMPTS },
          OR: [{ lockedUntil: null }, { lockedUntil: { lt: now } }],
        },
        data: { lockedUntil: fromNow(2 * MINUTE), autoAttempts: { increment: 1 } },
      })
      if (claimed.length === 0) return
      const attempt = claimed[0].autoAttempts
      const { sent } = await this.send(purchaseId, attempt === 1 ? 'initial' : 'retry')
      // Espera crescente entre tentativas: 2, 4, 8, 16… minutos.
      if (!sent) await this.prisma.purchase.update({ where: { id: purchaseId }, data: { lockedUntil: fromNow(2 ** attempt * MINUTE) } })
    } catch (error) {
      this.log.error(error instanceof Error ? error.stack : String(error))
    }
  }

  async retryPending() {
    const due = await this.prisma.purchase.findMany({
      where: {
        revokedAt: null,
        deliveryStatus: { in: ['pending', 'failed'] },
        autoAttempts: { lt: MAX_AUTO_ATTEMPTS },
        OR: [{ lockedUntil: null }, { lockedUntil: { lt: new Date() } }],
      },
      orderBy: { createdAt: 'asc' },
      take: 20,
      select: { id: true },
    })
    for (const { id } of due) await this.deliverAutomatically(id)
  }

  /** Reenvio pedido pela cliente. Toda tentativa conta no limite, mesmo a que falha. */
  async resend(userId: string, purchaseId: string): Promise<ResendResultDto> {
    const attempt = await this.prisma.$transaction(async (tx) => {
      // Trava a compra para que pedidos simultâneos não passem do limite.
      await tx.$queryRaw`SELECT id FROM purchases WHERE id = ${purchaseId}::uuid FOR UPDATE`
      const purchase = await tx.purchase.findFirst({ where: { id: purchaseId, userId, revokedAt: null } })
      if (!purchase) throw new NotFoundException('Compra não encontrada.')
      const used = await tx.deliveryAttempt.count({ where: { purchaseId, kind: 'resend', createdAt: { gte: startOfSaoPauloDay() } } })
      if (used >= MAX_RESENDS_PER_DAY) return null
      const { id } = await tx.deliveryAttempt.create({ data: { purchaseId, kind: 'resend' } })
      return { id, left: MAX_RESENDS_PER_DAY - used - 1 }
    })
    if (!attempt) return { sent: false, error: `Você já pediu ${MAX_RESENDS_PER_DAY} reenvios hoje. Tente de novo amanhã.`, left: 0 }
    return { ...(await this.send(purchaseId, 'resend', attempt.id)), left: attempt.left }
  }

  /** Reenvio pela administradora (sem limite diário). */
  async adminResend(purchaseId: string) {
    const purchase = await this.prisma.purchase.findFirst({ where: { id: purchaseId, revokedAt: null } })
    if (!purchase) throw new NotFoundException('Compra não encontrada.')
    return this.send(purchaseId, 'admin')
  }

  async confirm(userId: string, purchaseId: string) {
    const purchase = await this.prisma.purchase.findFirst({ where: { id: purchaseId, userId, revokedAt: null } })
    if (!purchase) throw new NotFoundException('Compra não encontrada.')
    if (!purchase.lastSentAt) throw new ConflictException('O e-mail desta compra ainda não foi enviado.')
    if (purchase.deliveryStatus !== 'confirmed') {
      await this.prisma.purchase.update({ where: { id: purchaseId }, data: { deliveryStatus: 'confirmed', deliveryError: null, confirmedAt: new Date() } })
    }
    return { ok: true }
  }

  /**
   * `null` = link inválido, vencido ou de compra reembolsada. No disco devolve o arquivo; no
   * Supabase Storage, um endereço temporário para redirecionar (o PDF não passa pela API).
   */
  async openDownload(rawToken: string) {
    const link = await this.prisma.downloadLink.findUnique({
      where: { tokenHash: sha256(rawToken) },
      include: { purchase: { include: { ebook: true } } },
    })
    if (!link || link.expiresAt <= new Date() || link.purchase.revokedAt) return null
    const { pdfPath, slug } = link.purchase.ebook
    if (!pdfPath) return null
    const filename = `${slug}.pdf`
    let result: { redirect: string } | { file: { stream: NodeJS.ReadableStream; size: number }; filename: string } | null = null
    if (this.storage.remote) {
      const url = await this.storage.pdfDownloadUrl(pdfPath, filename)
      result = url ? { redirect: url } : null
    } else {
      const file = await this.storage.openPdf(pdfPath)
      result = file ? { file, filename } : null
    }
    if (!result) return null
    await this.prisma.downloadLink.update({ where: { id: link.id }, data: { downloads: { increment: 1 } } })
    return result
  }

  async list(query: AdminPurchasesQuery): Promise<AdminPurchasesDto> {
    const where = query.status ? { deliveryStatus: query.status } : {}
    const [purchases, total] = await Promise.all([
      this.prisma.purchase.findMany({ where, ...skipTake(query), orderBy: { createdAt: 'desc' }, include: { ebook: true, user: true } }),
      this.prisma.purchase.count({ where }),
    ])
    return {
      total,
      items: purchases.map((p) => ({
        id: p.id,
        ebookTitle: p.ebook.title,
        customerName: p.user.fullName,
        email: p.email,
        status: p.deliveryStatus,
        error: p.deliveryError,
        lastSentAt: p.lastSentAt,
        confirmedAt: p.confirmedAt,
        revokedAt: p.revokedAt,
        purchasedAt: p.createdAt,
      })),
    }
  }

  private async send(purchaseId: string, kind: DeliveryAttemptKind, attemptId?: string): Promise<{ sent: boolean; error: string | null }> {
    const purchase = await this.prisma.purchase.findUniqueOrThrow({ where: { id: purchaseId }, include: { ebook: true, user: true } })
    const attempt = attemptId ?? (await this.prisma.deliveryAttempt.create({ data: { purchaseId, kind } })).id
    const days = this.env.DOWNLOAD_LINK_TTL_DAYS
    let error: string | null = null
    try {
      if (!purchase.ebook.pdfPath) throw new Error('E-book sem PDF')
      const token = randomToken()
      await this.prisma.downloadLink.create({ data: { purchaseId, tokenHash: sha256(token), expiresAt: fromNow(days * DAY) } })
      await this.mail.send({
        to: purchase.email,
        subject: `Seu e-book: ${purchase.ebook.title}`,
        paragraphs: [
          `Olá, ${purchase.user.fullName}!`,
          `Obrigada pela compra de "${purchase.ebook.title}". Seu PDF está pronto para baixar.`,
          `O link vale por ${days} dias. Depois disso, peça um novo em Minhas compras, no aplicativo.`,
        ],
        button: { label: 'Baixar PDF', url: `${this.env.PUBLIC_URL}/downloads/${token}` },
      })
    } catch (cause) {
      this.log.error(`Compra ${purchaseId}: ${cause instanceof Error ? cause.message : cause}`)
      error = SEND_ERROR
    }

    await this.prisma.deliveryAttempt.update({ where: { id: attempt }, data: { success: !error, error } })
    if (error) {
      // Um reenvio que falha não apaga o fato de o e-mail já ter sido entregue antes.
      await this.prisma.purchase.updateMany({ where: { id: purchaseId, deliveryStatus: { in: ['pending', 'failed'] } }, data: { deliveryStatus: 'failed', deliveryError: error } })
    } else {
      await this.prisma.purchase.update({ where: { id: purchaseId }, data: { lastSentAt: new Date(), deliveryError: null } })
      await this.prisma.purchase.updateMany({ where: { id: purchaseId, deliveryStatus: { not: 'confirmed' } }, data: { deliveryStatus: 'sent' } })
    }
    return { sent: !error, error }
  }
}
