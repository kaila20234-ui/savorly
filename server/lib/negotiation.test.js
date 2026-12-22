import test from 'node:test'
import assert from 'node:assert/strict'
import { canStartNegotiationOffer, isAcceptedNegotiationOfferUsable } from './negotiation.js'

const now = new Date('2026-12-13T12:00:00.000Z')

test('allows another offer after a decline or expiration, but not while one is active', () => {
  assert.equal(canStartNegotiationOffer(null, now), true)
  assert.equal(canStartNegotiationOffer({ status: 'declined' }, now), true)
  assert.equal(canStartNegotiationOffer({ status: 'pending', expiresAt: new Date(now.getTime() + 1000) }, now), false)
  assert.equal(canStartNegotiationOffer({ status: 'pending', expiresAt: new Date(now.getTime() - 1000) }, now), true)
  assert.equal(canStartNegotiationOffer({ status: 'accepted', expiresAt: new Date(now.getTime() + 1000) }, now), false)
  assert.equal(canStartNegotiationOffer({ status: 'accepted', usedAt: now, expiresAt: new Date(now.getTime() + 1000) }, now), true)
})

test('an accepted offer is usable once before its expiry', () => {
  assert.equal(isAcceptedNegotiationOfferUsable({ status: 'accepted', expiresAt: new Date(now.getTime() + 1000) }, now), true)
  assert.equal(isAcceptedNegotiationOfferUsable({ status: 'accepted', expiresAt: new Date(now.getTime() + 1000), usedAt: now }, now), false)
  assert.equal(isAcceptedNegotiationOfferUsable({ status: 'accepted', expiresAt: now }, now), false)
  assert.equal(isAcceptedNegotiationOfferUsable({ status: 'pending', expiresAt: new Date(now.getTime() + 1000) }, now), false)
})
