import test from 'node:test'
import assert from 'node:assert/strict'
import { addBillingInterval, activateSellerPlanPayment } from './seller-plans.js'

test('adds monthly billing intervals without overflowing short months', () => {
  const start = new Date('2026-01-31T12:00:00.000Z')
  assert.equal(addBillingInterval(start, 'monthly').toISOString(), '2026-02-28T12:00:00.000Z')
})

test('adds annual billing intervals without overflowing leap days', () => {
  const start = new Date('2024-02-29T12:00:00.000Z')
  assert.equal(addBillingInterval(start, 'annually').toISOString(), '2025-02-28T12:00:00.000Z')
})

test('rejects a seller plan payment with mismatched amount before activating it', async () => {
  const payment = { status: 'pending', reference: 'seller-plan-1', amountKobo: 50000 }
  await assert.rejects(
    activateSellerPlanPayment(payment, {
      status: 'success',
      reference: 'seller-plan-1',
      amount: 100,
      currency: 'NGN',
      id: 1,
    }),
    /does not match the expected amount and currency/,
  )
})
