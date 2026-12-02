import { Injectable } from '@nestjs/common'
import { startOfSaoPauloDay } from '../common/time.js'
import { PrismaService } from '../prisma/prisma.module.js'
import type { LibraryDto } from './delivery.dto.js'
import { MAX_RESENDS_PER_DAY } from './delivery.service.js'

/** "Minhas compras". */
@Injectable()
export class LibraryService {
  constructor(private readonly prisma: PrismaService) {}

  async get(userId: string): Promise<LibraryDto> {
    const [purchases, orders] = await Promise.all([
      this.prisma.purchase.findMany({
        where: { userId, revokedAt: null },
        orderBy: { createdAt: 'desc' },
        include: {
          ebook: { select: { slug: true, title: true, subtitle: true, image: true, category: true } },
          review: { select: { status: true } },
          _count: { select: { attempts: { where: { kind: 'resend', createdAt: { gte: startOfSaoPauloDay() } } } } },
        },
      }),
      this.prisma.order.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 20 }),
    ])
    return {
      items: purchases.map((p) => ({
        id: p.id,
        email: p.email,
        status: p.deliveryStatus,
        error: p.deliveryError,
        lastSentAt: p.lastSentAt,
        confirmedAt: p.confirmedAt,
        purchasedAt: p.createdAt,
        ebook: p.ebook,
        review: p.review,
        resendsLeft: Math.max(0, MAX_RESENDS_PER_DAY - p._count.attempts),
      })),
      orders: orders.map((o) => ({ id: o.id, title: o.title, amount: Number(o.amount), status: o.status, createdAt: o.createdAt, environment: o.environment })),
      maxResends: MAX_RESENDS_PER_DAY,
    }
  }
}
