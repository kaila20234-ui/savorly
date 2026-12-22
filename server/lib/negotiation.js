export const negotiationOfferLifetimeMs = 48 * 60 * 60 * 1000
export const acceptedOfferLifetimeMs = 24 * 60 * 60 * 1000

export function canStartNegotiationOffer(offer, now = new Date()) {
  if (!offer || offer.status === 'declined') return true
  if (offer.status === 'pending' || offer.status === 'accepted') {
    return Boolean(offer.usedAt) || new Date(offer.expiresAt) <= now
  }
  return true
}

export function isAcceptedNegotiationOfferUsable(offer, now = new Date()) {
  return Boolean(
    offer
    && offer.status === 'accepted'
    && !offer.usedAt
    && new Date(offer.expiresAt) > now,
  )
}
