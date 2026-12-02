import assert from 'node:assert/strict'
import { test } from 'node:test'
import { GoogleIdentityService } from '../../dist/auth/google-identity.service.js'

function serviceWithPayload(payload) {
  const service = new GoogleIdentityService({ GOOGLE_OAUTH_CLIENT_IDS: 'web-client, ios-client,web-client' })
  service.client.verifyIdToken = async ({ audience }) => {
    assert.deepEqual(audience, ['web-client', 'ios-client'])
    return { getPayload: () => payload }
  }
  return service
}

test('Google ID token exige e-mail confirmado', async () => {
  const service = serviceWithPayload({
    sub: 'google-subject',
    email: 'cliente@example.com',
    email_verified: false,
  })
  await assert.rejects(service.verify('token'), (error) => error.getStatus() === 401)
})

test('Google identity normaliza e-mail e nome depois da validação do token', async () => {
  const service = serviceWithPayload({
    sub: 'google-subject',
    email: ' Cliente@Example.com ',
    email_verified: true,
    name: ' Cliente Teste ',
  })
  assert.deepEqual(await service.verify('token'), { email: 'cliente@example.com', fullName: 'Cliente Teste' })
})

test('Google login falha fechado sem client IDs permitidos', async () => {
  const service = new GoogleIdentityService({})
  await assert.rejects(service.verify('token'), (error) => error.getStatus() === 503)
})
