import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { startApi } from '../helpers.mjs'

let api, dir
before(async () => {
  api = await startApi()
  dir = await mkdtemp(join(tmpdir(), 'nutri-import-'))
})
after(async () => {
  await api?.stop()
  await rm(dir, { recursive: true, force: true })
})

const at = '2026-01-02T03:04:05+00:00'
const ids = Object.fromEntries(['user', 'post', 'ebook', 'order', 'bundle', 'purchase', 'attempt'].map((k) => [k, randomUUID()]))
const data = () => ({
  users: [{ id: ids.user, email: 'Velha@Teste.com', full_name: null, email_confirmed_at: at, created_at: at, encrypted_password: 'x', roles: ['admin'] }],
  posts: [{ id: ids.post, slug: 'p', title: 'T', excerpt: 'E', category: 'Fitness', image: 'bowl', read_minutes: 3, body: 'B', published: true, published_at: '2026-10-05', created_at: at, updated_at: at }],
  ebooks: [{ id: ids.ebook, slug: 'sem-pdf', title: 'E', subtitle: 'S', category: 'Fitness', image: 'bowl', price: 47, old_price: null, pages: 9, recipes: null, badge: null, description: 'D', includes: [], for_who: [], active: true, sort_order: 1, created_at: at }],
  store_settings: [{ id: 1, bundle_title: 'Kit', bundle_description: 'D', bundle_price: 147, bundle_active: true, support_email: 'a@b.com', checkout_mode: 'test' }],
  orders: ['order', 'bundle'].map((k) => ({
    id: ids[k], user_id: ids.user, kind: k === 'order' ? 'ebook' : 'bundle', ebook_id: k === 'order' ? ids.ebook : null, title: 'E', amount: 47, status: k === 'order' ? 'approved' : 'pending', environment: 'test',
    mp_preference_id: null, mp_payment_id: null, paid_at: k === 'order' ? at : null, created_at: at,
  })),
  purchases: [{ id: ids.purchase, user_id: ids.user, ebook_id: ids.ebook, order_id: ids.order, email: 'velha@teste.com', delivery_status: 'pending', delivery_error: null, last_sent_at: null, confirmed_at: null, created_at: at }],
  delivery_attempts: [{ id: ids.attempt, purchase_id: ids.purchase, user_id: ids.user, kind: 'resend', success: true, error: null, created_at: at }],
})

async function importer(content, ...flags) {
  const file = join(dir, 'dados.json')
  await writeFile(file, JSON.stringify(content))
  return new Promise((resolve) => execFile(process.execPath, ['dist/cli/import-supabase.js', file, ...flags], { env: process.env }, (error, stdout, stderr) => resolve({ ok: !error, stdout, stderr })))
}
const counts = () => Promise.all([api.prisma.user.count(), api.prisma.post.count(), api.prisma.ebook.count(), api.prisma.order.count(), api.prisma.purchase.count(), api.prisma.deliveryAttempt.count()])

test('simulação e erro não gravam nada', async () => {
  const dry = await importer(data())
  assert.ok(dry.ok, dry.stderr)
  assert.deepEqual(await counts(), [0, 0, 0, 0, 0, 0])
  const broken = data()
  broken.purchases[0].order_id = randomUUID()
  assert.equal((await importer(broken, '--apply')).ok, false)
  assert.deepEqual(await counts(), [0, 0, 0, 0, 0, 0])
  assert.equal(Number((await api.prisma.storeSettings.findFirst()).bundlePrice), 0)
})

test('grava, pode repetir, e preserva o que foi editado na API', async () => {
  const result = await importer(data(), '--apply')
  assert.ok(result.ok, result.stderr)
  assert.deepEqual(await counts(), [1, 1, 1, 2, 1, 1])
  await api.prisma.post.update({ where: { id: ids.post }, data: { title: 'Editado' } })
  await api.prisma.storeSettings.update({ where: { id: 1 }, data: { bundleTitle: 'Meu kit' } })
  const repeated = await importer(data(), '--apply')
  assert.ok(repeated.ok, repeated.stderr)
  assert.deepEqual(await counts(), [1, 1, 1, 2, 1, 1])
  assert.equal((await api.prisma.post.findFirst()).title, 'Editado')
  assert.equal((await api.prisma.storeSettings.findFirst()).bundleTitle, 'Meu kit')
})

test('não importa papel de admin nem senha; entra por "Esqueci minha senha"', async () => {
  const user = await api.prisma.user.findFirst()
  assert.equal(user.role, 'customer')
  assert.equal(user.email, 'velha@teste.com')
  assert.match(user.passwordHash, /^\$argon2id\$/)
  await api.call('POST', '/auth/forgot-password', { body: { email: user.email } })
  const message = await api.eventually(() => api.mail.outbox.find((m) => m.to === user.email))
  await api.call('POST', '/auth/reset-password', { body: { token: api.tokenFrom(message), password: 'nova-senha-1' } })
  const login = await api.call('POST', '/auth/login', { body: { email: user.email, password: 'nova-senha-1' } })
  assert.equal(login.status, 200)
  assert.equal((await api.call('GET', '/admin/orders', { token: login.body.accessToken })).status, 403)
  assert.equal((await api.call('GET', '/me/library', { token: login.body.accessToken })).body.items.length, 1)
})

test('datas, itens do kit e nenhum e-mail automático para compras importadas', async () => {
  assert.match((await api.call('GET', '/posts/p')).body.publishedAt, /^2026-10-05/)
  assert.equal(await api.prisma.orderItem.count({ where: { orderId: ids.bundle } }), 1)
  const { DeliveryService } = await import('../../dist/delivery/delivery.service.js')
  const before = api.mail.outbox.length
  await api.app.get(DeliveryService).retryPending()
  assert.equal(api.mail.outbox.length, before)
})

test('e-book sem PDF aparece na loja, mas nem ele nem o kit podem ser cobrados', async () => {
  const user = await api.customer()
  const buy = (body) => api.call('POST', '/checkout', { token: user.token, body })
  assert.equal((await api.call('GET', '/catalog')).body.ebooks.length, 1)
  for (const body of [{ kind: 'ebook', slug: 'sem-pdf' }, { kind: 'bundle' }]) {
    const result = await buy(body)
    assert.equal(result.status, 409)
    assert.match(result.body.message, /ainda não está disponível/)
  }
  assert.equal(api.mp.preferences.length, 0)
  // Um e-book com PDF e outro sem: o kit continua fechado.
  const { id, slug, ...rest } = await api.prisma.ebook.findFirst()
  await api.prisma.ebook.create({ data: { ...rest, slug: 'com-pdf', pdfPath: 'x.pdf' } })
  assert.equal((await buy({ kind: 'bundle' })).status, 409)
  assert.equal((await buy({ kind: 'ebook', slug: 'com-pdf' })).status, 201)
})
