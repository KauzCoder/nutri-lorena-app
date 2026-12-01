// Cria a administradora ou promove uma conta existente.
// Uso: ADMIN_EMAIL=... ADMIN_NAME=... ADMIN_PASSWORD=... npm run admin:create
import 'reflect-metadata'
import { Module } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { hashPassword } from '../auth/passwords.js'
import { EnvModule } from '../config/env.module.js'
import { PrismaModule, PrismaService } from '../prisma/prisma.module.js'

@Module({ imports: [EnvModule, PrismaModule] })
class CliModule {}

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
const fullName = process.env.ADMIN_NAME?.trim() || 'Administradora'
const password = process.env.ADMIN_PASSWORD
if (!email?.includes('@')) throw new Error('Defina ADMIN_EMAIL.')
if (password !== undefined && (password.length < 12 || password.length > 128)) throw new Error('ADMIN_PASSWORD precisa ter de 12 a 128 caracteres.')

const app = await NestFactory.createApplicationContext(CliModule, { logger: ['error'] })
try {
  const prisma = app.get(PrismaService)
  const existing = await prisma.user.findUnique({ where: { email } })
  if (existing) {
    // Conta existente: muda só o papel. A senha nunca é trocada por aqui.
    await prisma.user.update({ where: { email }, data: { role: 'admin' } })
    console.log(`${email} agora é administradora (senha mantida).`)
  } else {
    if (!password) throw new Error('Defina ADMIN_PASSWORD para criar a conta.')
    await prisma.user.create({ data: { email, fullName, role: 'admin', passwordHash: await hashPassword(password), emailVerifiedAt: new Date() } })
    console.log(`Administradora ${email} criada.`)
  }
} finally {
  await app.close()
}
