import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CouponsService } from '../../dist/coupons/coupons.module.js'

const service = new CouponsService({})

function tx({ type = 'percentage', value = 10, maxUses = null, usedCount = 0, reservations = 0, active = true } = {}) {
  const coupon = {
    id: 'coupon-id',
    code: 'SAVE10',
    type,
    value,
    maxUses,
    usedCount,
    active,
    validFrom: new Date(Date.now() - 60_000),
    validUntil: null,
  }
  return {
    async $queryRaw() {},
    coupon: { async findUnique() { return coupon } },
    couponUse: { async count() { return reservations } },
  }
}

test('cupom percentual arredonda o desconto em centavos', async () => {
  assert.deepEqual(await service.quote(tx(), ' save10 ', 49.9), {
    couponId: 'coupon-id',
    couponCode: 'SAVE10',
    subtotal: 49.9,
    discount: 4.99,
    amount: 44.91,
  })
})

test('cupom fixo desconta em centavos e não pode zerar o pedido', async () => {
  const result = await service.quote(tx({ type: 'fixed', value: 5 }), 'SAVE10', 49.9)
  assert.equal(result.discount, 5)
  assert.equal(result.amount, 44.9)
  await assert.rejects(service.quote(tx({ type: 'fixed', value: 49.9 }), 'SAVE10', 49.9), /não pode zerar/)
})

test('uso aprovado e reserva ativa respeitam o limite do cupom', async () => {
  await assert.rejects(service.quote(tx({ maxUses: 2, usedCount: 1, reservations: 1 }), 'SAVE10', 49.9), /usos disponíveis/)
})
