// Importa a exportação do Supabase (scripts/export-supabase.sql) para o banco da API.
// Uso: npm run import:supabase -- import/supabase.json            (simula)
//      npm run import:supabase -- import/supabase.json --apply    (grava)
//
// - Tudo em uma transação: qualquer problema desfaz tudo.
// - Pode repetir: linhas com o mesmo ID são mantidas como estão na API.
// - Papéis NÃO são importados: acesso de administradora é concedido manualmente (admin:create).
// - Senhas NÃO são importadas: a pessoa usa "Esqueci minha senha".
import 'reflect-metadata'
import { Module } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { readFile } from 'node:fs/promises'
import { z } from 'zod'
import { hashPassword } from '../auth/passwords.js'
import { randomToken } from '../common/crypto.js'
import { EnvModule } from '../config/env.module.js'
import { PrismaModule, PrismaService, type Tx } from '../prisma/prisma.module.js'

@Module({ imports: [EnvModule, PrismaModule] })
class CliModule {}

class Rollback extends Error {}

const id = z.guid()
const date = z.string().transform((value, ctx) => {
  // Data sem hora vira meia-noite UTC, que o app mostra como o mesmo dia.
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) ctx.addIssue({ code: 'custom', message: 'data inválida' })
  return parsed
})
const money = z.coerce.number().nonnegative()
const list = <T extends z.ZodType>(item: T) => z.array(item).nullable().transform((v) => v ?? [])

const exportSchema = z.object({
  users: list(z.object({ id, email: z.email(), full_name: z.string().nullable(), email_confirmed_at: date.nullable(), created_at: date })),
  posts: list(
    z.object({ id, slug: z.string(), title: z.string(), excerpt: z.string(), category: z.string(), image: z.string(), read_minutes: z.int(), body: z.string(), published: z.boolean(), published_at: date, created_at: date }),
  ),
  ebooks: list(
    z.object({
      id, slug: z.string(), title: z.string(), subtitle: z.string(), category: z.string(), image: z.string(), price: money.positive(), old_price: money.nullable(), pages: z.int(), recipes: z.int().nullable(),
      badge: z.string().nullable(), description: z.string(), includes: z.array(z.string()), for_who: z.array(z.string()), active: z.boolean(), sort_order: z.int(), created_at: date,
    }),
  ),
  store_settings: list(z.object({ bundle_title: z.string(), bundle_description: z.string(), bundle_price: money, bundle_active: z.boolean(), support_email: z.string() })),
  orders: list(
    z.object({
      id, user_id: id, kind: z.enum(['ebook', 'bundle']), ebook_id: id.nullable(), title: z.string(), amount: money.positive(), status: z.enum(['pending', 'approved', 'rejected', 'cancelled']),
      environment: z.enum(['test', 'production']), mp_preference_id: z.string().nullable(), mp_payment_id: z.string().nullable(), paid_at: date.nullable(), created_at: date,
    }),
  ),
  purchases: list(
    z.object({
      id, user_id: id, ebook_id: id, order_id: id, email: z.string(), delivery_status: z.enum(['pending', 'sent', 'failed', 'confirmed']), delivery_error: z.string().nullable(),
      last_sent_at: date.nullable(), confirmed_at: date.nullable(), created_at: date,
    }),
  ),
  delivery_attempts: list(z.object({ id, purchase_id: id, kind: z.string(), success: z.boolean(), error: z.string().nullable(), created_at: date })),
})

type Count = { novos: number; existentes: number }
const ATTEMPT_KINDS = ['initial', 'retry', 'resend', 'admin'] as const

const args = process.argv.slice(2)
const apply = args.includes('--apply')
const file = args.find((a) => !a.startsWith('--'))
if (!file) throw new Error('Informe o arquivo: npm run import:supabase -- import/supabase.json [--apply]')

const data = exportSchema.parse(JSON.parse(await readFile(file, 'utf8')))
const report: Record<string, Count> = {}

/** Cria só o que ainda não existe. Conflito de slug ou e-mail com outro ID lança erro e desfaz tudo. */
async function each<T extends { id: string }>(name: string, rows: T[], exists: (id: string) => Promise<unknown>, create: (row: T) => Promise<unknown>) {
  const count: Count = (report[name] = { novos: 0, existentes: 0 })
  for (const row of rows) {
    if (await exists(row.id)) count.existentes++
    else {
      await create(row)
      count.novos++
    }
  }
}

async function run(tx: Tx) {
  await each('contas', data.users, (id) => tx.user.findUnique({ where: { id } }), async (u) =>
    tx.user.create({
      data: {
        id: u.id,
        email: u.email.trim().toLowerCase(),
        fullName: u.full_name?.trim() || 'Cliente',
        passwordHash: await hashPassword(randomToken()),
        emailVerifiedAt: u.email_confirmed_at,
        createdAt: u.created_at,
      },
    }),
  )
  await each('artigos', data.posts, (id) => tx.post.findUnique({ where: { id } }), ({ read_minutes, published_at, created_at, ...p }) =>
    tx.post.create({ data: { ...p, readMinutes: read_minutes, publishedAt: published_at, createdAt: created_at } }),
  )
  await each('e-books', data.ebooks, (id) => tx.ebook.findUnique({ where: { id } }), ({ old_price, for_who, sort_order, created_at, ...e }) =>
    tx.ebook.create({ data: { ...e, oldPrice: old_price, forWho: for_who, sortOrder: sort_order, createdAt: created_at } }),
  )
  await each('pedidos', data.orders, (id) => tx.order.findUnique({ where: { id } }), (o) => {
    const ebookIds = o.kind === 'ebook' ? [o.ebook_id].filter((v) => v !== null) : data.ebooks.map((e) => e.id)
    if (ebookIds.length === 0) throw new Error(`Pedido ${o.id} sem e-book.`)
    return tx.order.create({
      data: {
        id: o.id,
        userId: o.user_id,
        kind: o.kind,
        title: o.title,
        subtotal: o.amount,
        discount: 0,
        amount: o.amount,
        status: o.status,
        environment: o.environment,
        platform: 'web',
        preferenceId: o.mp_preference_id,
        paymentId: o.mp_payment_id,
        approvedAt: o.status === 'approved' ? (o.paid_at ?? o.created_at) : o.paid_at,
        createdAt: o.created_at,
        items: { create: ebookIds.map((ebookId) => ({ ebookId })) },
      },
    })
  })
  await each('compras', data.purchases, (id) => tx.purchase.findUnique({ where: { id } }), (p) =>
    tx.purchase.create({
      data: {
        id: p.id,
        userId: p.user_id,
        ebookId: p.ebook_id,
        orderId: p.order_id,
        email: p.email,
        deliveryStatus: p.delivery_status,
        deliveryError: p.delivery_error,
        lastSentAt: p.last_sent_at,
        confirmedAt: p.confirmed_at,
        createdAt: p.created_at,
        // Esgota as tentativas automáticas: importar nunca dispara e-mails. O reenvio manual funciona.
        autoAttempts: 99,
      },
    }),
  )
  await each('envios', data.delivery_attempts, (id) => tx.deliveryAttempt.findUnique({ where: { id } }), (a) =>
    tx.deliveryAttempt.create({
      data: { id: a.id, purchaseId: a.purchase_id, kind: ATTEMPT_KINDS.find((k) => k === a.kind) ?? 'initial', success: a.success, error: a.error, createdAt: a.created_at },
    }),
  )

  const settings = data.store_settings[0]
  if (settings) {
    // Só preenche a configuração inicial; nunca sobrescreve o que já foi editado na API.
    const { count } = await tx.storeSettings.updateMany({
      where: { id: 1, bundlePrice: 0, supportEmail: '' },
      data: {
        bundleTitle: settings.bundle_title,
        bundleDescription: settings.bundle_description,
        bundlePrice: settings.bundle_price,
        bundleActive: settings.bundle_active && settings.bundle_price > 0,
        supportEmail: settings.support_email,
      },
    })
    report['configuração da loja'] = { novos: count, existentes: 1 - count }
  }
  if (!apply) throw new Rollback()
}

const app = await NestFactory.createApplicationContext(CliModule, { logger: ['error'] })
try {
  await app
    .get(PrismaService)
    .$transaction(run, { maxWait: 30_000, timeout: 300_000 })
    .catch((error) => {
      if (!(error instanceof Rollback)) throw error
    })
  console.table(report)
  console.log(apply ? 'Importação gravada.' : 'Simulação: nada foi gravado. Repita com --apply para gravar.')
} finally {
  await app.close()
}
