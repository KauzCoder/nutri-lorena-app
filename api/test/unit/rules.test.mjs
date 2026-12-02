import assert from 'node:assert/strict'
import { test } from 'node:test'
import { hmacSha256 } from '../../dist/common/crypto.js'
import { escapeHtml } from '../../dist/common/html.js'
import { startOfSaoPauloDay } from '../../dist/common/time.js'
import { parseEnv } from '../../dist/config/env.js'
import { isValidSignature } from '../../dist/payments/mercado-pago-signature.guard.js'
import { summarizePayments } from '../../dist/payments/payment-status.js'

const payment = (status, extra = {}) => ({ id: 1, status, transaction_amount: 49.9, currency_id: 'BRL', date_created: '2026-01-01', ...extra })

test('o dia vira à meia-noite de São Paulo', () => {
  assert.equal(startOfSaoPauloDay(new Date('2026-05-10T02:59:00Z')).toISOString(), '2026-05-09T03:00:00.000Z')
  assert.equal(startOfSaoPauloDay(new Date('2026-05-10T03:00:00Z')).toISOString(), '2026-05-10T03:00:00.000Z')
})

test('resumo dos pagamentos', () => {
  assert.equal(summarizePayments([], 49.9), null)
  assert.equal(summarizePayments([payment('rejected', { date_created: '2026-02-01' }), payment('approved')], 49.9).status, 'approved')
  assert.equal(summarizePayments([payment('approved', { transaction_amount: 1 })], 49.9), null, 'valor menor não aprova')
  assert.equal(summarizePayments([payment('approved', { currency_id: 'ARS' })], 49.9), null, 'outra moeda não aprova')
  assert.equal(summarizePayments([payment('charged_back')], 49.9).status, 'refunded')
  assert.equal(summarizePayments([payment('rejected'), payment('in_process')], 49.9).status, 'pending')
  assert.equal(summarizePayments([payment('rejected'), payment('cancelled', { date_created: '2026-02-01' })], 49.9).status, 'cancelled')
})

test('assinatura do webhook', () => {
  const v1 = hmacSha256('s', 'id:123;request-id:req;ts:99;')
  assert.ok(isValidSignature('s', `ts=99,v1=${v1}`, '123', 'req'))
  assert.ok(!isValidSignature('s', `ts=99,v1=${v1}`, '124', 'req'))
  assert.ok(!isValidSignature('outro', `ts=99,v1=${v1}`, '123', 'req'))
  assert.ok(!isValidSignature('s', '', '123', 'req'))
})

test('ambiente: produção exige https, SMTP e Mercado Pago', () => {
  const base = { PUBLIC_URL: 'http://localhost:1', DATABASE_URL: 'postgresql://a@b/c', JWT_ACCESS_SECRET: 'x'.repeat(32) }
  assert.equal(parseEnv(base).PORT, 3333)
  assert.throws(() => parseEnv({ ...base, NODE_ENV: 'production' }), /PUBLIC_URL[\s\S]*SMTP_HOST[\s\S]*MP_ACCESS_TOKEN[\s\S]*MP_WEBHOOK_SECRET/)
  assert.throws(() => parseEnv({ ...base, JWT_ACCESS_SECRET: 'curto-demais' }), (e) => !e.message.includes('curto-demais'))
})

test('HTML é escapado', () => assert.equal(escapeHtml('<a href="x">'), '&lt;a href=&quot;x&quot;&gt;'))

test('ambiente na Vercel: exige Supabase Storage e CRON_SECRET, e desliga o agendador interno', () => {
  const base = { PUBLIC_URL: 'http://localhost:1', DATABASE_URL: 'postgresql://a@b/c', JWT_ACCESS_SECRET: 'x'.repeat(32) }
  assert.equal(parseEnv(base).JOBS_ENABLED, true)
  const vercel = { ...base, VERCEL: '1', SUPABASE_URL: 'https://abc.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'k'.repeat(40), CRON_SECRET: 's'.repeat(20) }
  assert.equal(parseEnv(vercel).JOBS_ENABLED, false)
  assert.equal(parseEnv({ ...vercel, JOBS_ENABLED: 'true' }).JOBS_ENABLED, true)
  assert.throws(() => parseEnv({ ...base, NODE_ENV: 'production', VERCEL: '1', PUBLIC_URL: 'https://api.test', RESEND_API_KEY: 're_x', MP_ACCESS_TOKEN: 'a', MP_WEBHOOK_SECRET: 'b' }), /SUPABASE_URL[\s\S]*CRON_SECRET/)
})
