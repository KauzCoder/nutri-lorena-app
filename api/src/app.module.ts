import { Module } from '@nestjs/common'
import { APP_FILTER } from '@nestjs/core'
import { ThrottlerModule } from '@nestjs/throttler'
import { AuthModule } from './auth/auth.module.js'
import { CatalogModule } from './catalog/catalog.module.js'
import { ApiExceptionFilter } from './common/exception.filter.js'
import { MINUTE } from './common/time.js'
import { EnvModule } from './config/env.module.js'
import { Env } from './config/env.js'
import { CouponsModule } from './coupons/coupons.module.js'
import { DeliveryModule } from './delivery/delivery.module.js'
import { HealthModule } from './health/health.module.js'
import { JobsModule } from './jobs/jobs.module.js'
import { MailModule } from './mail/mail.service.js'
import { MediaModule } from './media/media.module.js'
import { OrdersModule } from './orders/orders.module.js'
import { PostsModule } from './posts/posts.module.js'
import { PrismaModule } from './prisma/prisma.module.js'
import { ReviewsModule } from './reviews/reviews.module.js'
import { StorageModule } from './storage/storage.service.js'
import { PostgresThrottlerStorage } from './throttling/postgres-throttler.storage.js'
import { ThrottlerStorageModule } from './throttling/throttler-storage.module.js'

@Module({
  imports: [
    EnvModule,
    ThrottlerModule.forRootAsync({
      imports: [ThrottlerStorageModule],
      inject: [Env, PostgresThrottlerStorage],
      useFactory: (env: Env, storage: PostgresThrottlerStorage) => ({
        throttlers: [{ name: 'default', limit: 120, ttl: MINUTE }],
        errorMessage: 'Muitas tentativas. Aguarde um pouco e tente de novo.',
        skipIf: () => !env.THROTTLE_ENABLED,
        storage,
      }),
    }),
    PrismaModule,
    MailModule,
    StorageModule,
    AuthModule,
    PostsModule,
    CatalogModule,
    CouponsModule,
    MediaModule,
    OrdersModule,
    DeliveryModule,
    ReviewsModule,
    JobsModule,
    HealthModule,
  ],
  providers: [{ provide: APP_FILTER, useClass: ApiExceptionFilter }],
})
export class AppModule {}
