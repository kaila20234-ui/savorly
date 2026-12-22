import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  deliveryAreaKey,
  deliveryAreaLabel,
  isDeliveryAreaKey,
  normalizeDeliveryAreas,
  storeCoversDeliveryArea,
} from './delivery-areas.js'

test('normalizes and deduplicates delivery areas without changing display labels', () => {
  const areas = normalizeDeliveryAreas([
    { state: 'Lagos', city: 'Ikeja', area: 'Opebi', deliveryFeeCents: 150000 },
    { state: ' lagos ', city: 'IKEJA', area: ' opebi ', deliveryFeeCents: 0 },
  ])
  assert.equal(areas.length, 1)
  assert.equal(areas[0].key, 'lagos/ikeja/opebi')
  assert.equal(deliveryAreaLabel(areas[0]), 'Opebi, Ikeja, Lagos')
  assert.equal(areas[0].deliveryFeeCents, 150000)
})

test('checks exact seller delivery coverage and validates keys', () => {
  const area = { state: 'Lagos', city: 'Ikeja', area: 'Opebi' }
  const store = { deliveryAreas: [{ ...area, key: deliveryAreaKey(area) }] }
  assert.equal(isDeliveryAreaKey('lagos/ikeja/opebi'), true)
  assert.equal(isDeliveryAreaKey('../ikeja/opebi'), false)
  assert.equal(storeCoversDeliveryArea(store, 'lagos/ikeja/opebi'), true)
  assert.equal(storeCoversDeliveryArea(store, 'lagos/ikeja/allen'), false)
})

test('requires a valid non-negative delivery fee in minor currency units', () => {
  assert.throws(() => normalizeDeliveryAreas([
    { state: 'Lagos', city: 'Ikeja', area: 'Opebi', deliveryFeeCents: -1 },
  ]))
  assert.throws(() => normalizeDeliveryAreas([
    { state: 'Lagos', city: 'Ikeja', area: 'Opebi', deliveryFeeCents: 100_000_001 },
  ]))
})
