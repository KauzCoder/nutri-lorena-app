import { Injectable, Logger, Module } from '@nestjs/common'
import { Cron, CronExpression, ScheduleModule } from '@nestjs/schedule'
import { DAY, fromNow } from '../common/time.js'
import { Env } from '../config/env.js'
import { DeliveryModule } from '../delivery/delivery.module.js'
import { DeliveryService } from '../delivery/delivery.service.js'
import { OrdersModule } from '../orders/orders.module.js'
import { OrdersService } from '../orders/orders.service.js'
import { PrismaService } from '../prisma/prisma.module.js'

/** Tarefas em segundo plano. `waitForCompletion` evita que uma execução atropele a outra. */
@Injectable()
export class JobsService {
  private readonly log = new Logger(JobsService.name)

  constructor(
    private readonly env: Env,
    private readonly delivery: DeliveryService,
    private readonly orders: OrdersService,
    private readonly prisma: PrismaService,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE, { waitForCompletion: true })
  retryDeliveries() {
    return this.run('reenvio de PDFs', () => this.delivery.retryPending())
  }

  @Cron(CronExpression.EVERY_10_MINUTES, { waitForCompletion: true })
  reconcileOrders() {
    return this.run('conferência de pagamentos', () => this.orders.reconcilePending())
  }

  @Cron(CronExpression.EVERY_DAY_AT_4AM, { waitForCompletion: true })
  cleanUp() {
    return this.run('limpeza', async () => {
      const now = new Date()
      const month = fromNow(-30 * DAY)
      await this.prisma.session.deleteMany({ where: { OR: [{ expiresAt: { lt: now } }, { revokedAt: { lt: month } }] } })
      await this.prisma.refreshToken.deleteMany({ where: { expiresAt: { lt: now } } })
      await this.prisma.userToken.deleteMany({ where: { expiresAt: { lt: now } } })
      await this.prisma.downloadLink.deleteMany({ where: { expiresAt: { lt: month } } })
      await this.prisma.throttleCounter.deleteMany({
        where: {
          expiresAt: { lte: now },
          OR: [{ blockedUntil: null }, { blockedUntil: { lte: now } }],
        },
      })
    })
  }

  private async run(name: string, task: () => Promise<void>) {
    if (!this.env.JOBS_ENABLED) return
    try {
      await task()
    } catch (error) {
      this.log.error(`Falha na tarefa "${name}": ${error instanceof Error ? error.stack : error}`)
    }
  }
}

@Module({ imports: [ScheduleModule.forRoot(), DeliveryModule, OrdersModule], providers: [JobsService] })
export class JobsModule {}
