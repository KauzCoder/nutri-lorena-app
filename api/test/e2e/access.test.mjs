import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { startApi } from '../helpers.mjs'

let api
before(async () => (api = await startApi({ THROTTLE_ENABLED: 'true' })))
after(() => api?.stop())

// Qualquer rota nova fora desta lista precisa exigir login: o teste falha se alguém esquecer o guard.
const PUBLIC = new Set([
  'GET /health',
  'GET /posts',
  'GET /posts/{slug}',
  'GET /catalog',
  'GET /ebooks/{slug}/reviews',
  'GET /media/{path}',
  'GET /downloads/{token}',
  'GET /checkout/return',
  'POST /orders/{id}/sync',
  'POST /webhooks/mercadopago',
  'POST /auth/register',
  'POST /auth/login',
  'POST /auth/google',
  'POST /auth/refresh',
  'POST /auth/logout',
  'POST /auth/verify-email',
  'POST /auth/resend-verification',
  'POST /auth/forgot-password',
  'POST /auth/reset-password',
])

async function routes() {
  const spec = (await api.call('GET', '/docs-json')).body
  return Object.entries(spec.paths).flatMap(([path, methods]) => Object.entries(methods).map(([m, op]) => ({ method: m.toUpperCase(), path, op, key: `${m.toUpperCase()} ${path}` })))
}
const fill = (path) => path.replace(/\{\w+\}/g, '00000000-0000-4000-8000-000000000000')

test('toda rota fora da lista pública responde 401 sem login, e o Swagger mostra o cadeado', async () => {
  const all = await routes()
  const guarded = all.filter((r) => !PUBLIC.has(r.key))
  assert.ok(guarded.length >= 20, `só ${guarded.length} rotas protegidas`)
  for (const r of guarded) {
    assert.equal((await api.call(r.method, fill(r.path))).status, 401, r.key)
    assert.ok(r.op.security?.length, `${r.key} sem cadeado no Swagger`)
  }
  const keys = new Set(all.map((r) => r.key))
  for (const key of PUBLIC) assert.ok(keys.has(key), `${key} não existe mais`)
  for (const r of all) assert.ok(r.op.summary, `${r.key} sem resumo no Swagger`)
})

test('cliente comum recebe 403 em toda rota admin', async () => {
  const user = await api.customer()
  const admin = (await routes()).filter((r) => r.path.startsWith('/admin'))
  assert.ok(admin.length >= 14)
  for (const r of admin) assert.equal((await api.call(r.method, fill(r.path), { token: user.token })).status, 403, r.key)
})

test('limite de tentativas de login', async () => {
  const statuses = []
  for (let i = 0; i < 12; i++) statuses.push((await api.call('POST', '/auth/login', { body: { email: 'a@b.com', password: 'x' } })).status)
  assert.ok(statuses.includes(401))
  assert.equal(statuses.at(-1), 429)
})

test('cabeçalhos de segurança e CORS', async () => {
  const ok = await api.call('GET', '/health', { headers: { Origin: 'https://site.test' } })
  assert.deepEqual(ok.body, { status: 'ok' })
  assert.equal(ok.headers.get('access-control-allow-origin'), 'https://site.test')
  assert.equal(ok.headers.get('x-content-type-options'), 'nosniff')
  assert.equal(ok.headers.get('x-powered-by'), null)
  const evil = await api.call('GET', '/health', { headers: { Origin: 'https://evil.test' } })
  assert.equal(evil.headers.get('access-control-allow-origin'), null)
})
