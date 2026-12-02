import { Module } from '@nestjs/common'
import { APP_GUARD } from '@nestjs/core'
import { JwtModule } from '@nestjs/jwt'
import { ThrottlerGuard } from '@nestjs/throttler'
import { AccountPagesController } from './account-pages.controller.js'
import { AuthController } from './auth.controller.js'
import { AuthService } from './auth.service.js'
import { GoogleIdentityService } from './google-identity.service.js'
import { JwtAuthGuard } from './guards/jwt-auth.guard.js'
import { RolesGuard } from './guards/roles.guard.js'
import { SessionService } from './session.service.js'

@Module({
  imports: [JwtModule.register({})],
  controllers: [AuthController, AccountPagesController],
  providers: [
    AuthService,
    GoogleIdentityService,
    SessionService,
    // Ordem importa: limite de requisições → autenticação → papel.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
  exports: [SessionService],
})
export class AuthModule {}
