import { Controller, Get, Headers, HttpCode, Injectable, Logger, Module, NotFoundException, Param, UnauthorizedException } from '@nestjs/common'
import { Cron, CronExpression, ScheduleModule } from '@nestjs/schedule'
import { ApiExcludeController } from '@nestjs/swagger'
import { SkipThrottle } from '@nestjs/throttler'
import { Public } from '../auth/decorators.js'
import { safeEqual } from '../common/crypto.js'
import { DAY, fromNow } from '../common/time.js'
import { Env } from '../config/env.js'
import { DeliveryModule } from '../delivery/delivery.module.js'
import { DeliveryService } from '../delivery/delivery.service.js'
import { OrdersModule } from '../orders/orders.module.js'
import { OrdersService } from '../orders/orders.service.js'
import { PrismaService } from '../prisma/prisma.module.js'

export type JobName = 'retry-deliveries' | 'reconcile-orders' | 'cleanup'

/**
 * Tarefas em segundo plano. Num servidor (Docker, Render, dev) rodam pelo agendador interno;
 * na Vercel (JOBS_ENABLED=false) o Vercel Cron chama /internal/cron/<tarefa>. `waitForCompletion`
 * evita que uma execução atropele a outra.
 */
@Injectable()
export class JobsService {
  private readonly log = new Logger(JobsService.name)

  constructor(
    private readonly env: Env,
    private readonly delivery: DeliveryService,
    private readonly orders: OrdersService,
    private readonly prisma: PrismaService,
  ) {}

  private readonly tasks: Record<JobName, { name: string; run: () => Promise<void> }> = {
    'retry-deliveries': { name: 'reenvio de PDFs', run: () => this.delivery.retryPending() },
    'reconcile-orders': { name: 'conferência de pagamentos', run: () => this.orders.reconcilePending() },
    cleanup: {
      name: 'limpeza',
      run: async () => {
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
      },
    },
  }

  @Cron(CronExpression.EVERY_MINUTE, { waitForCompletion: true })
  retryDeliveries() {
    return this.scheduled('retry-deliveries')
  }

  @Cron(CronExpression.EVERY_10_MINUTES, { waitForCompletion: true })
  reconcileOrders() {
    return this.scheduled('reconcile-orders')
  }

  @Cron(CronExpression.EVERY_DAY_AT_4AM, { waitForCompletion: true })
  cleanUp() {
    return this.scheduled('cleanup')
  }

  isJob(name: string): name is JobName {
    return Object.hasOwn(this.tasks, name)
  }

  /** Executa uma tarefa agora. `false` = falhou (o erro vai para o log). */
  async run(job: JobName) {
    const { name, run } = this.tasks[job]
    try {
      await run()
      return true
    } catch (error) {
      this.log.error(`Falha na tarefa "${name}": ${error instanceof Error ? error.stack : error}`)
      return false
    }
  }

  private async scheduled(job: JobName) {
    if (this.env.JOBS_ENABLED) await this.run(job)
  }
}

/** Chamado pelo Vercel Cron, que envia "Authorization: Bearer <CRON_SECRET>". */
@ApiExcludeController()
@Public()
@SkipThrottle()
@Controller('internal/cron')
export class CronController {
  constructor(
    private readonly jobs: JobsService,
    private readonly env: Env,
  ) {}

  @Get(':job')
  @HttpCode(200)
  async trigger(@Param('job') job: string, @Headers('authorization') authorization?: string) {
    const secret = this.env.CRON_SECRET
    if (!secret || !authorization || !safeEqual(authorization, `Bearer ${secret}`)) throw new UnauthorizedException()
    if (!this.jobs.isJob(job)) throw new NotFoundException()
    return { job, ok: await this.jobs.run(job) }
  }
}

@Module({ imports: [ScheduleModule.forRoot(), DeliveryModule, OrdersModule], controllers: [CronController], providers: [JobsService] })
export class JobsModule {}
