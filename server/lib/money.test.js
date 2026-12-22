import test from 'node:test'
import assert from 'node:assert/strict'
import { calculateMarketplaceFee, calculateOrderTotals } from './money.js'

test('calculates the marketplace fee in whole minor units', () => {
  assert.equal(calculateMarketplaceFee(1250, 1000), 125)
  assert.equal(calculateMarketplaceFee(50, 1000), 5)
  assert.equal(calculateMarketplaceFee(1250, 0), 0)
})

test('adds seller delivery fees to buyer totals without charging marketplace commission on delivery', () => {
  assert.deepEqual(calculateOrderTotals(12500, 1500, 1000), {
    marketplaceFeeCents: 1250,
    totalCents: 14000,
  })
  assert.deepEqual(calculateOrderTotals(12500, 0, 1000), {
    marketplaceFeeCents: 1250,
    totalCents: 12500,
  })
})
