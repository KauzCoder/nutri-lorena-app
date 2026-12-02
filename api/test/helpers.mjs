// Sobe a API de verdade contra um banco descartável (nutri_test) e um Mercado Pago simulado.
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { loadEnvFile } from 'node:process'
import pg from 'pg'

export const WEBHOOK_SECRET = 'segredo-do-webhook-de-teste'
export const PASSWORD = 'senha-de-teste-123'
export const PDF = Buffer.from('%PDF-1.4\nconteudo de teste\n%%EOF')
export const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')

async function recreateDatabase() {
  try {
    loadEnvFile('.env')
  } catch {
    /* CI define TEST_DATABASE_URL */
  }
  const url = new URL(process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL)
  if (!process.env.TEST_DATABASE_URL) url.pathname = '/nutri_test'
  const name = url.pathname.slice(1)
  if (!/^\w+_test$/.test(name)) throw new Error('O banco de teste precisa terminar em _test.')
  const admin = new URL(url)
  admin.pathname = '/postgres'
  admin.search = ''
  const client = new pg.Client({ connectionString: admin.href })
  await client.connect()
  await client.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`)
  await client.query(`CREATE DATABASE ${name}`)
  await client.end()
  process.env.DATABASE_URL = url.href
  execFileSync(process.execPath, [createRequire(import.meta.url).resolve('prisma/build/index.js'), 'migrate', 'deploy'], { stdio: 'pipe' })
}

async function fakeMercadoPago() {
  const state = { payments: [], preferences: [], down: false }
  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://x')
    const send = (status, body) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body))
    if (state.down) return send(500, {})
    if (req.headers.authorization !== 'Bearer TEST-token') return send(401, {})
    if (req.method === 'POST' && url.pathname === '/checkout/preferences') {
      let raw = ''
      req.on('data', (c) => (raw += c))
      req.on('end', () => {
        const key = req.headers['x-idempotency-key']
        const previous = state.preferences.find((p) => p.idempotencyKey === key)
        if (previous) {
          send(200, { id: previous.id, init_point: 'https://mp.test/pagar', sandbox_init_point: 'https://mp.test/sandbox' })
          return
        }
        const preference = { ...JSON.parse(raw), idempotencyKey: key, id: `pref-${state.preferences.length + 1}` }
        state.preferences.push(preference)
        send(201, { id: preference.id, init_point: 'https://mp.test/pagar', sandbox_init_point: 'https://mp.test/sandbox' })
      })
      return
    }
    if (url.pathname === '/v1/payments/search') {
      return send(200, { results: state.payments.filter((p) => p.external_reference === url.searchParams.get('external_reference')) })
    }
    const payment = state.payments.find((p) => url.pathname === `/v1/payments/${p.id}`)
    return payment ? send(200, payment) : send(404, {})
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  return { state, server, url: `http://127.0.0.1:${server.address().port}` }
}

export async function startApi(extraEnv = {}) {
  await recreateDatabase()
  const mp = await fakeMercadoPago()
  const storage = await mkdtemp(join(tmpdir(), 'nutri-api-'))
  Object.assign(process.env, {
    NODE_ENV: 'test',
    PUBLIC_URL: 'http://localhost:3999',
    WEB_URL: 'https://site.test',
    JWT_ACCESS_SECRET: 'x'.repeat(48),
    GOOGLE_OAUTH_CLIENT_IDS: 'google-web-client.test,google-ios-client.test,google-android-client.test',
    MP_API_URL: mp.url,
    MP_ACCESS_TOKEN: 'TEST-token',
    MP_WEBHOOK_SECRET: WEBHOOK_SECRET,
    MP_ENVIRONMENT: 'test',
    SMTP_HOST: '',
    // Nunca usa a chave real do .env: os testes não enviam e-mail de verdade.
    RESEND_API_KEY: '',
    CRON_SECRET: 'segredo-do-cron-de-teste-123',
    SUPABASE_URL: '',
    SUPABASE_SERVICE_ROLE_KEY: '',
    STORAGE_DIR: storage,
    JOBS_ENABLED: 'false',
    THROTTLE_ENABLED: 'false',
    SWAGGER_ENABLED: 'true',
    ...extraEnv,
  })
  const { createApp } = await import('../dist/create-app.js')
  const { MailService } = await import('../dist/mail/mail.service.js')
  const { PrismaService } = await import('../dist/prisma/prisma.module.js')
  const { Env } = await import('../dist/config/env.js')
  const app = await createApp({ logger: false })
  await app.listen(0, '127.0.0.1')
  const base = await app.getUrl()
  const prisma = app.get(PrismaService)

  const mail = { outbox: [], fail: false }
  app.get(MailService).send = async (message) => {
    if (mail.fail) throw new Error('SMTP fora do ar')
    mail.outbox.push(message)
  }

  async function call(method, path, { body, token, headers, form, redirect } = {}) {
    const res = await fetch(base + path, {
      method,
      redirect: redirect ?? 'manual',
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        // Testes ficam parados entre chamadas: não reaproveita conexão que o servidor já fechou.
        Connection: 'close',
        ...headers,
      },
      body: form ?? (body !== undefined ? JSON.stringify(body) : undefined),
    })
    const type = res.headers.get('content-type') ?? ''
    const raw = Buffer.from(await res.arrayBuffer())
    return { status: res.status, headers: res.headers, raw, body: type.includes('json') && raw.length ? JSON.parse(raw) : raw.toString() }
  }

  const tokenFrom = (message) => new URL(message.button.url).searchParams.get('token')

  /** Conta pronta e logada. */
  async function customer({ role = 'customer', email = `c-${randomUUID()}@teste.com` } = {}) {
    await call('POST', '/auth/register', { body: { email, password: PASSWORD, fullName: 'Cliente Teste' } })
    await call('POST', '/auth/verify-email', { body: { token: tokenFrom(mail.outbox.findLast((m) => m.to === email)) } })
    if (role === 'admin') await prisma.user.update({ where: { email }, data: { role } })
    const { body } = await call('POST', '/auth/login', { body: { email, password: PASSWORD } })
    return { email, id: body.user.id, token: body.accessToken, refreshToken: body.refreshToken }
  }

  /** Espera uma condição de segundo plano (ex.: e-mail enviado depois da resposta). */
  async function eventually(check, message = 'condição não atendida') {
    for (let i = 0; i < 60; i++) {
      const value = await check()
      if (value) return value
      await new Promise((r) => setTimeout(r, 50))
    }
    throw new Error(message)
  }

  async function stop() {
    await app.close()
    mp.server.closeAllConnections()
    await new Promise((r) => mp.server.close(r))
    await rm(storage, { recursive: true, force: true })
  }

  return { app, base, env: app.get(Env), prisma, mail, mp: mp.state, call, customer, tokenFrom, eventually, stop }
}
