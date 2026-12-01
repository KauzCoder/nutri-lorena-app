import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { PASSWORD, startApi } from '../helpers.mjs'

let api
before(async () => (api = await startApi()))
after(() => api?.stop())

const refresh = (refreshToken) => api.call('POST', '/auth/refresh', { body: { refreshToken } })
const me = (token) => api.call('GET', '/auth/me', { token })

test('cadastro → confirmação → login', async () => {
  const email = 'Ana@Teste.com '
  const created = await api.call('POST', '/auth/register', { body: { email, password: PASSWORD, fullName: 'Ana' } })
  assert.equal(created.status, 201)
  const dup = await api.call('POST', '/auth/register', { body: { email: 'ana@teste.com', password: PASSWORD, fullName: 'Ana' } })
  assert.equal(dup.status, 409)

  const login = (password = PASSWORD) => api.call('POST', '/auth/login', { body: { email: 'ana@teste.com', password } })
  const early = await login()
  assert.equal(early.status, 403)
  assert.match(early.body.message, /Confirme seu e-mail/)
  assert.equal((await login('errada-errada')).status, 401, 'senha errada não revela que falta confirmar')

  const token = api.tokenFrom(api.mail.outbox.findLast((m) => m.to === 'ana@teste.com'))
  const page = await api.call('GET', `/conta/confirmar?token=${token}`)
  assert.match(page.body, /<form/)
  assert.equal((await login()).status, 403, 'abrir o link (GET) não confirma sozinho')
  const form = new URLSearchParams({ token })
  assert.match((await api.call('POST', '/conta/confirmar', { form })).body, /E-mail confirmado/)
  assert.equal((await api.call('POST', '/auth/verify-email', { body: { token } })).status, 400, 'uso único')

  const ok = await login()
  assert.equal(ok.status, 200)
  assert.equal(ok.body.user.role, 'customer')
  assert.ok(!JSON.stringify(ok.body).includes('passwordHash'))
  assert.equal((await me(ok.body.accessToken)).body.email, 'ana@teste.com')
})

test('validação em português e campos extras recusados', async () => {
  const r = await api.call('POST', '/auth/register', { body: { email: 'x', password: '123', fullName: 'A', role: 'admin' } })
  assert.equal(r.status, 400)
  assert.ok(r.body.message.includes('A senha precisa ter pelo menos 8 caracteres.'))
  assert.ok(r.body.message.includes('O campo role não é um campo aceito.'))
  const bad = await fetch(`${api.base}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' })
  assert.equal(bad.status, 400)
})

test('rotação do refresh token e detecção de reuso', async () => {
  api.env.REFRESH_REUSE_GRACE_SECONDS = 0
  const user = await api.customer()
  const first = await refresh(user.refreshToken)
  assert.equal(first.status, 200)
  assert.notEqual(first.body.refreshToken, user.refreshToken)
  assert.equal((await me(first.body.accessToken)).status, 200)

  assert.equal((await refresh(user.refreshToken)).status, 401, 'token já trocado')
  assert.equal((await refresh(first.body.refreshToken)).status, 401, 'o reuso derruba a sessão inteira')
  assert.equal((await me(first.body.accessToken)).status, 401, 'inclusive o access token')
  api.env.REFRESH_REUSE_GRACE_SECONDS = 10
})

test('renovações simultâneas dentro da tolerância não deslogam', async () => {
  const user = await api.customer()
  const results = await Promise.all([1, 2, 3, 4].map(() => refresh(user.refreshToken)))
  assert.deepEqual(results.map((r) => r.status), [200, 200, 200, 200])
  assert.equal((await refresh(results[0].body.refreshToken)).status, 200)
})

test('refresh token vencido, inventado ou no banco em texto puro', async () => {
  const user = await api.customer()
  assert.equal((await refresh('inventado')).status, 401)
  const stored = await api.prisma.refreshToken.findFirst({ where: { session: { userId: user.id } } })
  assert.notEqual(stored.tokenHash, user.refreshToken)
  await api.prisma.refreshToken.update({ where: { id: stored.id }, data: { expiresAt: new Date(0) } })
  assert.equal((await refresh(user.refreshToken)).status, 401)
})

test('access token adulterado, de outro segredo ou ausente', async () => {
  const user = await api.customer()
  const [h, , s] = user.token.split('.')
  const payload = Buffer.from(JSON.stringify({ sub: user.id, sid: user.id })).toString('base64url')
  const none = `${Buffer.from('{"alg":"none"}').toString('base64url')}.${payload}.`
  for (const token of [`${h}.${payload}.${s}`, none, 'x', undefined]) assert.equal((await me(token)).status, 401)
  assert.equal((await me(user.refreshToken)).status, 401, 'refresh token não serve como access token')
})

test('logout, sessões e sair de todos', async () => {
  const user = await api.customer()
  const other = (await api.call('POST', '/auth/login', { body: { email: user.email, password: PASSWORD } })).body
  const list = (await api.call('GET', '/auth/sessions', { token: user.token })).body
  assert.equal(list.length, 2)
  assert.equal(list.filter((s) => s.current).length, 1)

  const stranger = await api.customer()
  const target = list.find((s) => !s.current).id
  assert.equal((await api.call('DELETE', `/auth/sessions/${target}`, { token: stranger.token })).status, 404)
  assert.equal((await api.call('DELETE', `/auth/sessions/${target}`, { token: user.token })).status, 204)
  assert.equal((await me(other.accessToken)).status, 401)

  assert.equal((await api.call('POST', '/auth/logout', { body: { refreshToken: user.refreshToken } })).status, 204)
  assert.equal((await me(user.token)).status, 401)
  assert.equal((await refresh(user.refreshToken)).status, 401)
  assert.equal((await api.call('POST', '/auth/logout-all', { token: stranger.token })).status, 204)
  assert.equal((await me(stranger.token)).status, 401)
})

test('esqueci a senha não revela contas e redefinir encerra as sessões', async () => {
  const user = await api.customer()
  const ask = (email) => api.call('POST', '/auth/forgot-password', { body: { email } })
  const [known, unknown] = [await ask(user.email), await ask('ninguem@teste.com')]
  assert.deepEqual(known.body, unknown.body)
  const message = await api.eventually(() => api.mail.outbox.findLast((m) => m.to === user.email && /nova senha/.test(m.subject)))
  assert.ok(!api.mail.outbox.some((m) => m.to === 'ninguem@teste.com'))

  const token = api.tokenFrom(message)
  const reset = (password) => api.call('POST', '/auth/reset-password', { body: { token, password } })
  assert.equal((await reset('nova-senha-456')).status, 200)
  assert.equal((await reset('nova-senha-789')).status, 400, 'uso único')
  assert.equal((await me(user.token)).status, 401)
  assert.equal((await api.call('POST', '/auth/login', { body: { email: user.email, password: PASSWORD } })).status, 401)
  assert.equal((await api.call('POST', '/auth/login', { body: { email: user.email, password: 'nova-senha-456' } })).status, 200)
})

test('trocar a senha mantém só a sessão atual', async () => {
  const user = await api.customer()
  const other = (await api.call('POST', '/auth/login', { body: { email: user.email, password: PASSWORD } })).body
  const change = (currentPassword) => api.call('POST', '/auth/change-password', { token: user.token, body: { currentPassword, newPassword: 'outra-senha-1' } })
  assert.equal((await change('errada')).status, 400)
  assert.equal((await change(PASSWORD)).status, 200)
  assert.equal((await me(user.token)).status, 200)
  assert.equal((await me(other.accessToken)).status, 401)
})

test('páginas dos e-mails escapam o token', async () => {
  const page = await api.call('GET', `/conta/redefinir-senha?token=${encodeURIComponent('"><script>1</script>')}`)
  assert.ok(!page.body.includes('<script>'))
})
