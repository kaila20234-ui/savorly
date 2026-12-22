import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { test } from 'node:test'

process.env.JWT_SECRET ||= 'test-secret-with-at-least-thirty-two-characters'
const { getPaystackEventKey, hasValidPaystackSignature } = await import('./paystack.js')

test('validates Paystack webhook signatures against the raw payload', () => {
  const secret = 'paystack-test-secret'
  const body = Buffer.from('{"event":"charge.success","data":{"reference":"savorly-1"}}')
  const signature = createHmac('sha512', secret).update(body).digest('hex')

  assert.equal(hasValidPaystackSignature(body, signature, secret), true)
  assert.equal(hasValidPaystackSignature(Buffer.from(`${body} `), signature, secret), false)
  assert.equal(hasValidPaystackSignature(body, 'not-a-signature', secret), false)
})

test('identifies Paystack subscription and invoice events for webhook deduplication', () => {
  assert.equal(getPaystackEventKey({ subscription_code: 'SUB_test' }), 'SUB_test')
  assert.equal(getPaystackEventKey({ invoice: { id: 123 } }), '123')
  assert.equal(getPaystackEventKey({}), '')
  assert.equal(getPaystackEventKey(null), '')
})
