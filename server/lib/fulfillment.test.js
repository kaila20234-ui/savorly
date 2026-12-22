import test from 'node:test'
import assert from 'node:assert/strict'
import { parsePickupConfirmation } from './fulfillment.js'

test('requires a pickup location and collection window for pickup orders', () => {
  assert.deepEqual(parsePickupConfirmation('pickup', {
    pickupLocation: '12 Market Road, Ikeja',
    pickupWindow: 'Today, 3pm to 5pm',
  }), {
    pickupLocation: '12 Market Road, Ikeja',
    pickupWindow: 'Today, 3pm to 5pm',
    pickupInstructions: '',
  })

  assert.throws(() => parsePickupConfirmation('pickup', {
    pickupLocation: '',
    pickupWindow: '',
  }), { name: 'ZodError' })
})

test('does not require pickup details for local delivery orders', () => {
  assert.equal(parsePickupConfirmation('seller_delivery', {}), null)
})
