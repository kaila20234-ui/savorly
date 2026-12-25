import test from 'node:test'
import assert from 'node:assert/strict'
import { getPaymentDate, getSellerPayoutCents } from './order-payments.js'

test('uses the verified Paystack payment timestamp for receipts', () => {
  const date = getPaymentDate({ paid_at: '2026-12-22T09:30:00.000Z' })
  assert.equal(date.toISOString(), '2026-12-22T09:30:00.000Z')
})

test('uses the provided fallback when Paystack has no valid payment timestamp', () => {
  const fallbackDate = new Date('2026-12-22T09:30:00.000Z')
  assert.equal(getPaymentDate({ paid_at: 'invalid' }, fallbackDate), fallbackDate)
  assert.equal(getPaymentDate({}, fallbackDate), fallbackDate)
})

test('pays the seller the order total minus marketplace commission', () => {
  assert.equal(getSellerPayoutCents({ totalCents: 2500, marketplaceFeeCents: 250 }), 2250)
})

test('rejects invalid seller payout amounts', () => {
  assert.throws(() => getSellerPayoutCents({ totalCents: 100, marketplaceFeeCents: 100 }), RangeError)
})
