import { Router } from 'express'
import { Order } from '../models/Order.js'
import { Store } from '../models/Store.js'
import { User } from '../models/User.js'
import { SellerPlanPayment } from '../models/SellerPlanPayment.js'
import { PaystackEvent } from '../models/PaystackEvent.js'
import { AppError, asyncHandler } from '../lib/errors.js'
import { getSellerPayoutCents, markOrderPaid, markOrderPaymentFailed } from '../lib/order-payments.js'
import { activateSellerPlanPayment, addBillingInterval, failSellerPlanPayment } from '../lib/seller-plans.js'
import { getPaystackEventKey, hasValidPaystackSignature, requirePaystackKey } from '../services/paystack.js'

const router = Router()

router.post('/', asyncHandler(async (req, res) => {
  const secretKey = requirePaystackKey()
  const signature = req.get('x-paystack-signature')
  if (!hasValidPaystackSignature(req.body, signature, secretKey)) {
    throw new AppError(400, 'Invalid Paystack webhook signature.')
  }

  let event
  try {
    event = JSON.parse(req.body.toString('utf8'))
  } catch (error) {
    if (error instanceof SyntaxError) throw new AppError(400, 'Invalid Paystack webhook payload.')
    throw error
  }

  const eventKey = getPaystackEventKey(event.data)
  if (!event.event || !eventKey) throw new AppError(400, 'Paystack webhook is missing its event identity.')
  const eventId = `${event.event}:${eventKey}`

  try {
    await PaystackEvent.create({ eventId, eventType: event.event })
  } catch (error) {
    if (error?.code === 11000) return res.json({ received: true, duplicate: true })
    throw error
  }

  try {
    if (event.event === 'charge.success') {
      const paymentQuery = event.data.metadata?.kind === 'seller_plan'
        ? { _id: event.data.metadata.sellerPlanPaymentId, reference: event.data.reference }
        : { reference: event.data.reference }
      const payment = await SellerPlanPayment.findOne(paymentQuery).select('+paystackSubscriptionCode +paystackEmailToken')
      if (payment) {
        await activateSellerPlanPayment(payment, event.data)
      } else {
        const order = await Order.findOne({ paystackReference: event.data.reference })
        if (order) await markOrderPaid(order, event.data)
        else if (String(event.data.reference).startsWith('savorly-')) {
          throw new AppError(404, 'Order for this payment was not found.')
        }
      }
    } else if (event.event === 'charge.failed') {
      const payment = await SellerPlanPayment.findOne({ reference: event.data.reference })
      if (payment) {
        await failSellerPlanPayment(payment)
      } else {
        const order = await Order.findOne({ paystackReference: event.data.reference })
        if (order) await markOrderPaymentFailed(order)
      }
    } else if (event.event === 'subscription.create') {
      const email = event.data.customer?.email?.toLowerCase()
      const planCode = event.data.plan?.plan_code
      if (email && planCode) {
        const user = await User.findOne({ email, role: 'seller' }).select('_id')
        const store = user
          ? await Store.findOne({ owner: user._id }).select('+paystackSubscriptionCode +paystackEmailToken')
          : null
        if (store && store.planAutoRenew) {
          const payment = await SellerPlanPayment.findOne({
            store: store._id,
            paystackPlanCode: planCode,
            autoRenew: true,
            status: { $in: ['pending', 'paid'] },
          }).sort({ createdAt: -1 }).select('+paystackSubscriptionCode +paystackEmailToken')
          if (payment) {
            payment.paystackSubscriptionCode = event.data.subscription_code || ''
            payment.paystackEmailToken = event.data.email_token || ''
            await payment.save()
            if (payment.status === 'paid' && store.planTier === payment.planKey) {
              store.paystackSubscriptionCode = payment.paystackSubscriptionCode
              store.paystackEmailToken = payment.paystackEmailToken
              await store.save()
            }
          }
        }
      }
    } else if (event.event === 'invoice.payment_success') {
      const subscriptionCode = event.data.subscription?.subscription_code || event.data.subscription_code
      if (subscriptionCode) {
        const store = await Store.findOne({ paystackSubscriptionCode: subscriptionCode }).select('+paystackSubscriptionCode')
        if (store && store.planTier !== 'free') {
          const invoiceAmount = event.data.amount ?? event.data.invoice?.amount
          const invoiceCurrency = event.data.currency ?? event.data.invoice?.currency
          if (invoiceAmount !== undefined && invoiceAmount !== store.planPriceKobo) {
            throw new AppError(409, 'Paystack renewal amount does not match the configured seller plan.')
          }
          if (invoiceCurrency && invoiceCurrency.toLowerCase() !== 'ngn') {
            throw new AppError(409, 'Paystack renewal currency does not match the seller plan.')
          }
          const nextPaymentDate = event.data.next_payment_date || event.data.subscription?.next_payment_date
          const expiresAt = nextPaymentDate ? new Date(nextPaymentDate) : addBillingInterval(
            store.planExpiresAt > new Date() ? store.planExpiresAt : new Date(),
            store.planBillingInterval || 'monthly',
          )
          if (Number.isNaN(expiresAt.getTime())) throw new AppError(400, 'Paystack renewal contains an invalid next payment date.')
          store.planExpiresAt = expiresAt
          await store.save()
        }
      }
    } else if (event.event === 'subscription.disable' || event.event === 'subscription.not_renew') {
      const subscriptionCode = event.data.subscription_code || event.data.code
      if (subscriptionCode) {
        const store = await Store.findOne({ paystackSubscriptionCode: subscriptionCode })
          .select('+paystackSubscriptionCode +paystackEmailToken')
        if (store) {
          store.planAutoRenew = false
          store.paystackEmailToken = ''
          await store.save()
        }
      }
    } else if (event.event === 'refund.processed' || event.event === 'refund.failed') {
      const transactionId = event.data.transaction?.id ?? event.data.transaction
      const reference = event.data.transaction_reference ?? event.data.transaction?.reference
      const order = await Order.findOne({
        $or: [
          ...(reference ? [{ paystackReference: reference }] : []),
          ...(transactionId ? [{ paystackTransactionId: String(transactionId) }] : []),
        ],
      })
      if (order) {
        order.paymentStatus = event.event === 'refund.processed' ? 'refunded' : 'refund_pending'
        await order.save()
      }
    } else if (['transfer.success', 'transfer.failed', 'transfer.reversed'].includes(event.event)) {
      const order = await Order.findOne({ paystackTransferReference: event.data.reference })
      if (order) {
        if (event.event === 'transfer.success') {
          const matchesOrder = event.data.amount === getSellerPayoutCents(order)
            && event.data.currency?.toLowerCase() === order.currency
          await Order.updateOne(
            { _id: order._id, paystackTransferReference: event.data.reference, payoutStatus: { $in: ['transfer_pending', 'failed'] } },
            matchesOrder
              ? { $set: { payoutStatus: 'paid_out', paidOutAt: event.data.transferred_at ? new Date(event.data.transferred_at) : new Date() } }
              : { $set: { payoutStatus: 'failed' } },
          )
        } else if (event.event === 'transfer.failed') {
          await Order.updateOne(
            { _id: order._id, paystackTransferReference: event.data.reference, payoutStatus: 'transfer_pending' },
            { $set: { payoutStatus: 'failed' } },
          )
        } else {
          await Order.updateOne(
            { _id: order._id, paystackTransferReference: event.data.reference, payoutStatus: 'paid_out' },
            { $set: { payoutStatus: 'failed' } },
          )
        }
      }
    }
  } catch (error) {
    await PaystackEvent.deleteOne({ eventId })
    throw error
  }

  res.json({ received: true })
}))

export default router
