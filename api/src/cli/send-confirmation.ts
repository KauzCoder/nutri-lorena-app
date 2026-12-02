// Envia (de novo) o e-mail de confirmação para uma conta ainda não confirmada. Útil para testar o envio.
// Uso: npm run mail:confirmacao -- cliente@exemplo.com
import 'reflect-metadata'
import { Module } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { JwtModule } from '@nestjs/jwt'
import { AuthService, type VerificationResult } from '../auth/auth.service.js'
import { SessionService } from '../auth/session.service.js'
import { EnvModule } from '../config/env.module.js'
import { MailModule } from '../mail/mail.service.js'
import { PrismaModule } from '../prisma/prisma.module.js'

@Module({ imports: [EnvModule, PrismaModule, MailModule, JwtModule.register({})], providers: [AuthService, SessionService] })
class CliModule {}

const email = process.argv[2]?.trim().toLowerCase()
if (!email?.includes('@')) throw new Error('Informe o e-mail: npm run mail:confirmacao -- cliente@exemplo.com')

const MESSAGES: Record<VerificationResult, string> = {
  sent: `E-mail de confirmação enviado para ${email}.`,
  not_found: `Não existe conta com ${email}.`,
  already_verified: `${email} já está confirmado. Basta entrar no app.`,
  too_soon: 'Um link foi enviado há menos de 1 minuto. Aguarde e tente de novo.',
  failed: 'O envio falhou (veja o erro acima).',
}

const app = await NestFactory.createApplicationContext(CliModule, { logger: ['error', 'warn'] })
try {
  const result = await app.get(AuthService).sendVerificationIfPending(email)
  console.log(MESSAGES[result])
  if (result !== 'sent') process.exitCode = 1
} finally {
  await app.close()
}
