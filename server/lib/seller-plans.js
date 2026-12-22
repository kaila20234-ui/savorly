import { AppError } from './errors.js'
import { Store } from '../models/Store.js'

export function addBillingInterval(date, interval) {
  const result = new Date(date)
  const month = result.getUTCMonth()
  const day = result.getUTCDate()
  result.setUTCDate(1)
  result.setUTCMonth(month + (interval === 'annually' ? 12 : 1))
  const lastDay = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate()
  result.setUTCDate(Math.min(day, lastDay))
  return result
}

export async function activateSellerPlanPayment(payment, paymentData) {
  if (
    paymentData.status !== 'success'
    || paymentData.reference !== payment.reference
    || paymentData.amount !== payment.amountKobo
    || paymentData.currency?.toLowerCase() !== 'ngn'
  ) {
    throw new AppError(409, 'Seller plan payment does not match the expected amount and currency.')
  }
  if (payment.status === 'failed') throw new AppError(409, 'This seller plan payment has already failed.')

  const now = new Date()
  const store = await Store.findById(payment.store)
  if (!store) throw new AppError(404, 'Seller store for this plan payment was not found.')
  if (payment.status === 'paid' || payment.status === 'needs_support') return store
  if (store.planAutoRenew || (store.planTier !== 'free' && store.planExpiresAt > now)) {
    payment.status = 'needs_support'
    payment.paystackTransactionId = String(paymentData.id)
    await payment.save()
    return store
  }
  if (payment.status !== 'paid') {
    store.planTier = payment.planKey
    store.planExpiresAt = addBillingInterval(now, payment.billingInterval)
    store.planPriceKobo = payment.amountKobo
    store.planBillingInterval = payment.billingInterval
    store.planAutoRenew = payment.autoRenew
    store.paystackSubscriptionCode = payment.paystackSubscriptionCode || ''
    store.paystackEmailToken = payment.paystackEmailToken || ''
    await store.save()
    payment.status = 'paid'
    payment.paystackTransactionId = String(paymentData.id)
    await payment.save()
  }
  return store
}

export async function failSellerPlanPayment(payment) {
  if (payment.status !== 'pending') return false
  payment.status = 'failed'
  await payment.save()
  return true
}
