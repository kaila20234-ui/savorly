import { Listing } from '../models/Listing.js'
import { Order } from '../models/Order.js'
import { AppError } from './errors.js'

const pendingPaymentTimeout = 30 * 60 * 1000

export function getPaymentDate(payment, fallbackDate = new Date()) {
  const paidAt = payment.paid_at ? new Date(payment.paid_at) : null
  return paidAt && !Number.isNaN(paidAt.getTime()) ? paidAt : fallbackDate
}

export function getSellerPayoutCents(order) {
  if (
    !Number.isSafeInteger(order.totalCents)
    || !Number.isSafeInteger(order.marketplaceFeeCents)
    || order.totalCents < 1
    || order.marketplaceFeeCents < 0
    || order.marketplaceFeeCents >= order.totalCents
  ) {
    throw new RangeError('Order payout must be a positive safe integer.')
  }
  return order.totalCents - order.marketplaceFeeCents
}

export async function releaseInventory(orderItems) {
  await Promise.all(orderItems.map((item) => Listing.updateOne({ _id: item.listing }, { $inc: { quantity: item.quantity } })))
}

export async function markOrderPaid(order, payment) {
  if (
    payment.status !== 'success'
    || payment.id === undefined
    || payment.id === null
    || payment.reference !== order.paystackReference
    || payment.amount !== order.totalCents
    || payment.currency?.toLowerCase() !== order.currency
  ) {
    if (order.status === 'pending_payment') {
      order.status = 'needs_support'
      if (payment.status === 'success') {
        order.paymentStatus = 'paid'
        order.payoutStatus = 'held'
        order.paidAt = getPaymentDate(payment)
        if (payment.id !== undefined && payment.id !== null) order.paystackTransactionId = String(payment.id)
      }
      await order.save()
    }
    return false
  }

  if (order.status === 'expired' || order.status === 'payment_failed') {
    order.status = 'needs_support'
    order.paymentStatus = 'paid'
    order.payoutStatus = 'held'
    order.paidAt = getPaymentDate(payment)
    order.paystackTransactionId = String(payment.id)
    await order.save()
    return false
  }

  if (order.status === 'awaiting_seller' && order.paymentStatus === 'paid') return true

  const updated = await Order.findOneAndUpdate(
    { _id: order._id, status: 'pending_payment' },
    {
      $set: {
        status: 'awaiting_seller',
        paymentStatus: 'paid',
        payoutStatus: 'held',
        paidAt: getPaymentDate(payment),
        paystackTransactionId: String(payment.id),
      },
    },
    { returnDocument: 'after' },
  )
  if (updated) return true
  const latest = await Order.findById(order._id).select('status paymentStatus')
  return latest?.status === 'awaiting_seller' && latest.paymentStatus === 'paid'
}

export async function markOrderPaymentFailed(order, status = 'payment_failed') {
  const updated = await Order.findOneAndUpdate(
    { _id: order._id, status: 'pending_payment' },
    { $set: { status, paymentStatus: status === 'expired' ? 'expired' : 'failed' } },
    { returnDocument: 'after' },
  )
  if (updated) await releaseInventory(updated.items)
  return Boolean(updated)
}

export async function expirePendingOrders(now = new Date()) {
  const cutoff = new Date(now.getTime() - pendingPaymentTimeout)
  const expired = await Order.find({ status: 'pending_payment', reservedAt: { $lt: cutoff } }).select('_id')
  let count = 0
  for (const candidate of expired) {
    const updated = await Order.findOneAndUpdate(
      { _id: candidate._id, status: 'pending_payment', reservedAt: { $lt: cutoff } },
      { $set: { status: 'expired', paymentStatus: 'expired' } },
      { returnDocument: 'after' },
    )
    if (updated) {
      await releaseInventory(updated.items)
      count += 1
    }
  }
  return count
}

export function requireMatchingPayment(order, payment) {
  if (payment.reference !== order.paystackReference) throw new AppError(409, 'Payment reference does not match this order.')
}
