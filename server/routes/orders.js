import { Router } from 'express'
import { z } from 'zod'
import { Listing } from '../models/Listing.js'
import { Order } from '../models/Order.js'
import { User } from '../models/User.js'
import { AppError, asyncHandler } from '../lib/errors.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { config } from '../config.js'
import { calculateOrderTotals } from '../lib/money.js'
import { getSellerPayoutCents, markOrderPaid, markOrderPaymentFailed, releaseInventory, requireMatchingPayment } from '../lib/order-payments.js'
import { paystackRequest } from '../services/paystack.js'
import { deliveryAreaLabel, isDeliveryAreaKey, storeCoversDeliveryArea } from '../lib/delivery-areas.js'
import { Conversation } from '../models/Conversation.js'
import { isAcceptedNegotiationOfferUsable } from '../lib/negotiation.js'
import { AuditLog } from '../models/AuditLog.js'

const router = Router()
const checkoutSchema = z.object({
  items: z.array(z.object({
    listingId: z.string().min(1),
    quantity: z.number().int().min(1).max(100),
    negotiationConversationId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
    negotiationOfferId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  })).min(1).max(30),
  fulfillment: z.enum(['pickup', 'seller_delivery']),
  deliveryAddress: z.string().trim().max(500).default(''),
  deliveryAreaKey: z.string().max(250).default(''),
  deliveryFeeQuoteCents: z.number().int().min(0).max(100_000_000).default(0),
})

router.use(requireAuth, requireRole('buyer'))

router.get('/', asyncHandler(async (req, res) => {
  const items = await Order.find({ buyer: req.user._id })
    .populate('store', 'name slug city')
    .sort({ createdAt: -1 })
    .limit(100)
  res.json({ items })
}))

router.get('/verify', asyncHandler(async (req, res) => {
  const reference = z.string().min(1).max(100).parse(req.query.reference)
  const order = await Order.findOne({ buyer: req.user._id, paystackReference: reference })
  if (!order) throw new AppError(404, 'Order for this payment was not found.')
  const payment = await paystackRequest(`/transaction/verify/${encodeURIComponent(reference)}`)
  requireMatchingPayment(order, payment)
  if (payment.status === 'success') {
    const paid = await markOrderPaid(order, payment)
    if (paid) order.status = 'awaiting_seller'
    else order.status = (await Order.findById(order._id).select('status'))?.status || order.status
  } else if (payment.status === 'failed') {
    await markOrderPaymentFailed(order)
    order.status = 'payment_failed'
  }
  res.json({ orderId: order._id, status: payment.status, orderStatus: order.status, currency: order.currency, totalCents: order.totalCents })
}))

router.get('/:id', asyncHandler(async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, buyer: req.user._id }).populate('store', 'name slug city')
  if (!order) throw new AppError(404, 'Order not found.')
  res.json({ order })
}))

router.post('/checkout', asyncHandler(async (req, res) => {
  const input = checkoutSchema.parse(req.body)
  const negotiatedItems = input.items.filter((item) => item.negotiationConversationId || item.negotiationOfferId)
  if (negotiatedItems.length && (
    input.items.length !== 1
    || negotiatedItems.length !== 1
    || !negotiatedItems[0].negotiationConversationId
    || !negotiatedItems[0].negotiationOfferId
    || negotiatedItems[0].quantity !== 1
  )) {
    throw new AppError(400, 'An accepted negotiation offer can be used for one item in a separate checkout.')
  }
  const idempotencyKey = req.get('Idempotency-Key')
  if (!idempotencyKey || idempotencyKey.length > 200) throw new AppError(400, 'A valid Idempotency-Key header is required.')
  const existingOrder = await Order.findOne({ buyer: req.user._id, idempotencyKey })
  if (existingOrder) {
    if (existingOrder.checkoutUrl) return res.json({ orderId: existingOrder._id, checkoutUrl: existingOrder.checkoutUrl })
    throw new AppError(409, 'This checkout request was already processed.')
  }

  const quantities = new Map()
  for (const item of input.items) quantities.set(item.listingId, (quantities.get(item.listingId) ?? 0) + item.quantity)
  const listingIds = [...quantities.keys()]
  const listings = await Listing.find({ _id: { $in: listingIds }, status: 'active' })
    .populate({ path: 'store', select: '+paystackTransferRecipientCode' })
  if (listings.length !== listingIds.length) throw new AppError(409, 'One or more food items are no longer available.')

  const store = listings[0].store
  let selectedDeliveryArea = null
  if (!store || store.status !== 'approved') throw new AppError(409, 'This seller is not currently accepting orders.')
  const activeSeller = await User.exists({ _id: store.owner, role: 'seller', status: 'active' })
  if (!activeSeller) throw new AppError(409, 'This seller is not currently accepting orders.')
  if (listings.some((listing) => !listing.store._id.equals(store._id))) {
    throw new AppError(400, 'A checkout can only contain items from one seller.')
  }
  let negotiationConversation = null
  let negotiatedPriceCents = null
  if (negotiatedItems.length) {
    const [negotiatedItem] = negotiatedItems
    negotiationConversation = await Conversation.findOne({
      _id: negotiatedItem.negotiationConversationId,
      buyer: req.user._id,
      seller: store.owner,
      store: store._id,
      listing: negotiatedItem.listingId,
    })
    if (!negotiationConversation
      || !negotiationConversation.currentOffer?._id.equals(negotiatedItem.negotiationOfferId)
      || !isAcceptedNegotiationOfferUsable(negotiationConversation.currentOffer)) {
      throw new AppError(409, 'This accepted offer has expired or has already been used.')
    }
    negotiatedPriceCents = negotiationConversation.currentOffer.priceCents
    const negotiatedListing = listings.find((listing) => listing._id.equals(negotiatedItem.listingId))
    if (!negotiatedListing || negotiatedPriceCents > negotiatedListing.priceCents) {
      throw new AppError(409, 'The listed price changed after this offer. Ask the seller for a new price.')
    }
  }
  if (!store.paystackTransferRecipientCode || !store.payoutsEnabled) {
    throw new AppError(409, 'This seller has not completed marketplace payment setup.')
  }
  if (input.fulfillment === 'pickup' && !store.pickupEnabled) throw new AppError(400, 'This seller does not offer pickup.')
  if (input.fulfillment === 'seller_delivery' && !store.sellerDeliveryEnabled) throw new AppError(400, 'This seller does not offer delivery.')
  if (listings.some((listing) => input.fulfillment === 'pickup' ? !listing.pickupAvailable : !listing.sellerDeliveryAvailable)) {
    throw new AppError(400, 'One or more selected items do not support this fulfillment method.')
  }
  if (input.fulfillment === 'seller_delivery' && input.deliveryAddress.length < 8) {
    throw new AppError(400, 'Enter a complete Nigerian delivery address, including street, area, city, and state.')
  }
  if (input.fulfillment === 'seller_delivery') {
    if (!isDeliveryAreaKey(input.deliveryAreaKey)) throw new AppError(400, 'Choose your delivery area before checkout.')
    if (!storeCoversDeliveryArea(store, input.deliveryAreaKey)) {
      throw new AppError(400, 'This seller does not deliver to the selected area. Choose another area or seller.')
    }
    selectedDeliveryArea = store.deliveryAreas.find((area) => area.key === input.deliveryAreaKey)
    if (input.deliveryFeeQuoteCents !== selectedDeliveryArea.deliveryFeeCents) {
      throw new AppError(409, "The seller updated this area's delivery fee. Review the current fee in your bag and try again.")
    }
  }

  const reservations = []
  let order
  let claimedNegotiation = false
  let checkoutReady = false
  try {
    if (negotiationConversation) {
      const now = new Date()
      const claimed = await Conversation.findOneAndUpdate(
        {
          _id: negotiationConversation._id,
          buyer: req.user._id,
          __v: negotiationConversation.__v,
          'currentOffer._id': negotiatedItems[0].negotiationOfferId,
          'currentOffer.status': 'accepted',
          'currentOffer.usedAt': null,
          'currentOffer.expiresAt': { $gt: now },
        },
        { $set: { 'currentOffer.usedAt': now }, $inc: { __v: 1 } },
        { returnDocument: 'after' },
      )
      if (!claimed) throw new AppError(409, 'This accepted offer has expired or has already been used.')
      claimedNegotiation = true
    }

    const orderItems = []
    let subtotalCents = 0
    for (const listing of listings) {
      const quantity = quantities.get(listing._id.toString())
      const reserved = await Listing.findOneAndUpdate(
        { _id: listing._id, status: 'active', quantity: { $gte: quantity } },
        { $inc: { quantity: -quantity } },
        { returnDocument: 'after' },
      )
      if (!reserved) throw new AppError(409, `${listing.name} no longer has enough quantity available.`)
      reservations.push({ listing: listing._id, quantity })
      const unitPriceCents = negotiationConversation ? negotiatedPriceCents : listing.priceCents
      subtotalCents += unitPriceCents * quantity
      orderItems.push({ listing: listing._id, name: listing.name, unitPriceCents, quantity })
    }

    const deliveryFeeCents = selectedDeliveryArea?.deliveryFeeCents || 0
    const { marketplaceFeeCents, totalCents } = calculateOrderTotals(
      subtotalCents,
      deliveryFeeCents,
      config.marketplaceFeeBps,
    )
    order = await Order.create({
      buyer: req.user._id,
      store: store._id,
      items: orderItems,
      fulfillment: input.fulfillment,
      deliveryAddress: input.fulfillment === 'seller_delivery' ? input.deliveryAddress : '',
      deliveryArea: input.fulfillment === 'seller_delivery'
        ? deliveryAreaLabel(selectedDeliveryArea)
        : '',
      deliveryFeeCents,
      negotiationConversation: negotiationConversation?._id || null,
      negotiationOfferId: negotiationConversation?.currentOffer?._id || null,
      subtotalCents,
      marketplaceFeeCents,
      totalCents,
      idempotencyKey,
    })

    const reference = `savorly-${order._id}`
    const session = await paystackRequest('/transaction/initialize', {
      method: 'POST',
      body: {
        email: req.user.email,
        amount: order.totalCents,
        currency: order.currency.toUpperCase(),
        reference,
        callback_url: `${config.appOrigin}/?checkout=return`,
        metadata: { order_id: order._id.toString(), store_id: store._id.toString() },
      },
    })
    if (!session.authorization_url || session.reference !== reference) {
      throw new AppError(502, 'Paystack did not return a valid checkout session.')
    }

    order.paystackReference = reference
    order.checkoutUrl = session.authorization_url
    await order.save()
    checkoutReady = true
    res.status(201).json({ orderId: order._id, checkoutUrl: session.authorization_url })
  } catch (error) {
    if (order) {
      order.status = 'payment_failed'
      order.paymentStatus = 'failed'
      await order.save()
    }
    await releaseInventory(reservations)
    if (claimedNegotiation && !checkoutReady) {
      await Conversation.updateOne(
        { _id: negotiationConversation._id, 'currentOffer.usedAt': { $ne: null } },
        { $set: { 'currentOffer.usedAt': null } },
      )
    }
    throw error
  }
}))

router.post('/:id/confirm-receipt', asyncHandler(async (req, res) => {
  let order = await Order.findOne({ _id: req.params.id, buyer: req.user._id })
    .populate({ path: 'store', select: '+paystackTransferRecipientCode' })
  if (!order) throw new AppError(404, 'Order not found.')
  if (order.status !== 'completed') throw new AppError(409, 'Confirm receipt after the seller marks the order complete.')
  if (order.paymentStatus !== 'paid') throw new AppError(409, 'A verified payment is required before releasing seller funds.')
  if (order.payoutStatus === 'paid_out') return res.json({ payoutStatus: order.payoutStatus })

  let newlyConfirmed = false
  if (order.payoutStatus === 'held' || order.payoutStatus === 'failed') {
    if (!order.store?.paystackTransferRecipientCode || !order.store.payoutsEnabled) {
      throw new AppError(409, 'The seller payout account is unavailable. Contact marketplace support.')
    }
    const nextAttempt = order.payoutAttempt + 1
    const reference = `savorly-payout-${order._id}-${nextAttempt}`
    const claimed = await Order.findOneAndUpdate(
      { _id: order._id, status: 'completed', payoutStatus: order.payoutStatus, payoutAttempt: order.payoutAttempt },
      {
        $set: {
          payoutStatus: 'transfer_pending',
          buyerConfirmedAt: order.buyerConfirmedAt || new Date(),
          paystackTransferReference: reference,
          payoutAttempt: nextAttempt,
        },
      },
      { returnDocument: 'after' },
    )
    if (claimed) {
      newlyConfirmed = !order.buyerConfirmedAt
      order = await claimed.populate({ path: 'store', select: '+paystackTransferRecipientCode' })
    } else {
      order = await Order.findOne({ _id: order._id, buyer: req.user._id })
        .populate({ path: 'store', select: '+paystackTransferRecipientCode' })
      if (!order) throw new AppError(404, 'Order not found.')
    }
  }

  if (order.payoutStatus !== 'transfer_pending' || !order.paystackTransferReference) {
    throw new AppError(409, 'This order is not awaiting a seller payout.')
  }
  if (!order.store?.paystackTransferRecipientCode || !order.store.payoutsEnabled) {
    throw new AppError(409, 'The seller payout account is unavailable. Contact marketplace support.')
  }
  const payoutCents = getSellerPayoutCents(order)
  const transfer = await paystackRequest('/transfer', {
    method: 'POST',
    body: {
      source: 'balance',
      amount: payoutCents,
      recipient: order.store.paystackTransferRecipientCode,
      reference: order.paystackTransferReference,
      reason: `Order ${order._id} confirmed by buyer.`,
    },
  })
  if (transfer.reference !== order.paystackTransferReference) {
    throw new AppError(502, 'Paystack returned a transfer reference that does not match this order.')
  }
  if (transfer.amount !== payoutCents || transfer.currency?.toLowerCase() !== order.currency) {
    throw new AppError(502, 'Paystack returned payout details that do not match this order.')
  }
  if (transfer.status === 'otp') {
    throw new AppError(409, 'Paystack requires transfer approval. Disable transfer approval in Paystack before enabling seller payouts.')
  }
  if (!['success', 'pending'].includes(transfer.status)) {
    throw new AppError(502, 'Paystack did not confirm the seller payout request.')
  }
  if (transfer.transfer_code) {
    await Order.updateOne(
      { _id: order._id, paystackTransferReference: order.paystackTransferReference },
      { $set: { paystackTransferCode: String(transfer.transfer_code) } },
    )
  }
  if (newlyConfirmed) {
    await AuditLog.create({
      actor: req.user._id,
      action: 'order.confirm_receipt',
      targetType: 'Order',
      targetId: order._id,
    })
  }
  res.json({ payoutStatus: 'transfer_pending' })
}))

export default router
