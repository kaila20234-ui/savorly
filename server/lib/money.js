export function calculateMarketplaceFee(totalMinorUnits, feeBps) {
  return Math.round(totalMinorUnits * feeBps / 10000)
}

export function calculateOrderTotals(subtotalCents, deliveryFeeCents, marketplaceFeeBps) {
  if (!Number.isSafeInteger(subtotalCents) || subtotalCents < 1) throw new RangeError('Order subtotal must be a positive safe integer.')
  if (!Number.isSafeInteger(deliveryFeeCents) || deliveryFeeCents < 0) throw new RangeError('Delivery fee must be a non-negative safe integer.')
  const totalCents = subtotalCents + deliveryFeeCents
  if (!Number.isSafeInteger(totalCents)) throw new RangeError('Order total must be a safe integer.')
  return {
    marketplaceFeeCents: calculateMarketplaceFee(subtotalCents, marketplaceFeeBps),
    totalCents,
  }
}
