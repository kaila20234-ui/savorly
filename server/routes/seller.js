import express, { Router } from 'express'
import { randomUUID } from 'node:crypto'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import { Listing } from '../models/Listing.js'
import { Order } from '../models/Order.js'
import { Store } from '../models/Store.js'
import { AuditLog } from '../models/AuditLog.js'
import { SellerPlanPayment } from '../models/SellerPlanPayment.js'
import { SellerPlanSettings, defaultSellerPlans } from '../models/SellerPlanSettings.js'
import { AppError, asyncHandler } from '../lib/errors.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { paystackRequest } from '../services/paystack.js'
import { activateSellerPlanPayment } from '../lib/seller-plans.js'
import { config } from '../config.js'
import { deliveryAreasInputSchema, normalizeDeliveryAreas } from '../lib/delivery-areas.js'
import { parsePickupConfirmation } from '../lib/fulfillment.js'
import {
  MAX_IMAGE_UPLOAD_BYTES,
  normalizeListingImage,
  normalizeStoreCoverImage,
} from '../lib/profile-image.js'
import { uploadImage } from '../services/cloudinary.js'

const router = Router()
const imageUploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many image uploads. Try again later.' },
})
const listingInputSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().min(5).max(1500),
  category: z.string().trim().min(2).max(60),
  photoUrl: z.string().url().max(2048).refine((value) => /^https?:\/\//i.test(value), 'Photo URL must use HTTP or HTTPS.').or(z.literal('')).default(''),
  priceCents: z.number().int().min(50).max(100000000),
  quantity: z.number().int().min(0).max(10000),
  ingredients: z.array(z.string().trim().min(1).max(100)).max(40).default([]),
  allergens: z.array(z.string().trim().min(1).max(100)).max(30).default([]),
  pickupAvailable: z.boolean().default(true),
  sellerDeliveryAvailable: z.boolean().default(false),
})

async function getSellerStore(userId, includeSubscriptionDetails = false, includePayoutDetails = false) {
  const query = Store.findOne({ owner: userId })
  if (includeSubscriptionDetails) query.select('+paystackSubscriptionCode +paystackEmailToken')
  if (includePayoutDetails) query.select('+paystackTransferRecipientCode')
  const store = await query
  if (!store) throw new AppError(404, 'Seller store not found.')
  return store
}

async function getSellerPlanFeatures(store) {
  const settings = await SellerPlanSettings.findOne({ key: 'seller-plans' })
  const plans = settings?.plans || defaultSellerPlans
  const active = store.planTier === 'free' || (store.planExpiresAt && store.planExpiresAt > new Date())
  const tier = active ? store.planTier : 'free'
  return plans.find((plan) => plan.key === tier)?.features || plans[0].features
}

router.use(requireAuth, requireRole('seller'))

router.put('/images/listing', imageUploadLimiter, express.raw({ type: 'application/octet-stream', limit: MAX_IMAGE_UPLOAD_BYTES }), asyncHandler(async (req, res) => {
  const extension = req.get('X-Image-Extension')?.toLowerCase() || ''
  const contentType = req.get('X-Image-Type')?.toLowerCase() || ''
  const image = await normalizeListingImage(req.body, extension, contentType)
  const store = await getSellerStore(req.user._id)
  if (store.status === 'rejected' || store.status === 'suspended') {
    throw new AppError(403, 'This store cannot upload listing photos.')
  }
  const uploaded = await uploadImage(image, {
    folder: `savorly/stores/${store._id}/listings`,
    publicId: randomUUID(),
  })
  res.status(201).json({ photoUrl: uploaded.secureUrl })
}))

router.put('/images/store-cover', imageUploadLimiter, express.raw({ type: 'application/octet-stream', limit: MAX_IMAGE_UPLOAD_BYTES }), asyncHandler(async (req, res) => {
  const extension = req.get('X-Image-Extension')?.toLowerCase() || ''
  const contentType = req.get('X-Image-Type')?.toLowerCase() || ''
  const image = await normalizeStoreCoverImage(req.body, extension, contentType)
  const store = await getSellerStore(req.user._id)
  const features = await getSellerPlanFeatures(store)
  if (!features.coverImage) throw new AppError(403, 'A store cover image is not included in your seller plan.')
  const uploaded = await uploadImage(image, {
    folder: `savorly/stores/${store._id}`,
    publicId: 'cover',
  })
  store.coverImageUrl = uploaded.secureUrl
  store.coverImagePublicId = uploaded.publicId
  await store.save()
  res.status(201).json({ coverImageUrl: uploaded.secureUrl })
}))

router.get('/plans', asyncHandler(async (req, res) => {
  const [store, settings] = await Promise.all([
    getSellerStore(req.user._id, true),
    SellerPlanSettings.findOne({ key: 'seller-plans' }),
  ])
  const plans = settings?.plans || defaultSellerPlans
  const currentIsActive = store.planTier === 'free' || (store.planExpiresAt && store.planExpiresAt > new Date())
  const currentPlan = plans.find((plan) => plan.key === (currentIsActive ? store.planTier : 'free')) || plans[0]
  res.json({
    plans: plans.map(({ key, name, priceKobo, billingInterval, enabled, features }) => ({
      key, name, priceKobo, billingInterval, enabled, features,
    })),
    current: {
      key: currentPlan.key,
      name: currentPlan.name,
      priceKobo: currentIsActive && store.planTier !== 'free' ? store.planPriceKobo : currentPlan.priceKobo,
      billingInterval: currentIsActive && store.planTier !== 'free' ? store.planBillingInterval : currentPlan.billingInterval,
      expiresAt: store.planExpiresAt,
      autoRenew: store.planAutoRenew,
      canCancelRenewal: Boolean(store.planAutoRenew && store.paystackSubscriptionCode && store.paystackEmailToken),
    },
  })
}))

router.post('/plans/checkout', asyncHandler(async (req, res) => {
  const input = z.object({
    planKey: z.enum(['supper', 'ultra', 'pro']),
    autoRenew: z.boolean(),
  }).strict().parse(req.body)
  const store = await getSellerStore(req.user._id)
  if (store.planAutoRenew || (store.planTier !== 'free' && store.planExpiresAt > new Date())) {
    throw new AppError(409, 'Your current plan or automatic renewal is active. Cancel renewal or wait for the paid period to end before buying another plan.')
  }
  const settings = await SellerPlanSettings.findOne({ key: 'seller-plans' }).select('+plans.paystackPlanCode')
  const plan = settings?.plans.find((item) => item.key === input.planKey)
  if (!plan || !plan.enabled) throw new AppError(409, 'This seller plan is not currently available.')
  if (plan.priceKobo < 5000) throw new AppError(409, 'The administrator has not configured a valid price for this seller plan.')
  const pendingPayment = await SellerPlanPayment.findOne({
    store: store._id,
    status: 'pending',
    createdAt: { $gte: new Date(Date.now() - 30 * 60 * 1000) },
  })
  if (pendingPayment) throw new AppError(409, 'You already have a pending seller plan checkout. Finish it or try again after 30 minutes.')

  const reference = `savorly-plan-${randomUUID()}`
  const payment = await SellerPlanPayment.create({
    store: store._id,
    reference,
    planKey: plan.key,
    amountKobo: plan.priceKobo,
    billingInterval: plan.billingInterval,
    autoRenew: input.autoRenew,
  })

  try {
    let planCode = ''
    if (input.autoRenew) {
      if (!plan.paystackPlanCode) {
        const providerPlan = await paystackRequest('/plan', {
          method: 'POST',
          body: {
            name: `Savorly ${plan.name}`,
            amount: plan.priceKobo,
            interval: plan.billingInterval === 'annually' ? 'annually' : 'monthly',
            currency: 'NGN',
          },
        })
        if (!providerPlan.plan_code) throw new AppError(502, 'Paystack did not return a subscription plan code.')
        plan.paystackPlanCode = providerPlan.plan_code
        await settings.save()
      }
      planCode = plan.paystackPlanCode
      payment.paystackPlanCode = planCode
      await payment.save()
    }

    const body = {
      email: req.user.email,
      reference,
      callback_url: `${config.appOrigin}/?sellerPlan=return`,
      metadata: {
        kind: 'seller_plan',
        sellerPlanPaymentId: payment._id.toString(),
        storeId: store._id.toString(),
      },
      ...(input.autoRenew ? { plan: planCode } : { amount: plan.priceKobo, currency: 'NGN' }),
    }
    const session = await paystackRequest('/transaction/initialize', { method: 'POST', body })
    if (!session.authorization_url || session.reference !== reference) {
      throw new AppError(502, 'Paystack did not return a valid seller plan checkout session.')
    }
    res.status(201).json({ reference, checkoutUrl: session.authorization_url })
  } catch (error) {
    payment.status = 'failed'
    await payment.save()
    throw error
  }
}))

router.get('/plans/verify', asyncHandler(async (req, res) => {
  const reference = z.string().min(1).max(150).parse(req.query.reference)
  const store = await getSellerStore(req.user._id)
  const payment = await SellerPlanPayment.findOne({ store: store._id, reference })
    .select('+paystackSubscriptionCode +paystackEmailToken')
  if (!payment) throw new AppError(404, 'Seller plan payment was not found.')
  if (payment.status === 'failed') throw new AppError(409, 'Seller plan payment was not completed.')
  if (payment.status !== 'paid') {
    const result = await paystackRequest(`/transaction/verify/${encodeURIComponent(reference)}`)
    if (result.status === 'failed') {
      await failSellerPlanPayment(payment)
      throw new AppError(409, 'Seller plan payment was not completed.')
    }
    if (result.status !== 'success') throw new AppError(409, 'Seller plan payment is not confirmed yet.')
    await activateSellerPlanPayment(payment, result)
  }
  const updatedStore = await getSellerStore(req.user._id)
  res.json({
    needsSupport: payment.status === 'needs_support',
    planTier: updatedStore.planTier,
    expiresAt: updatedStore.planExpiresAt,
    autoRenew: updatedStore.planAutoRenew,
  })
}))

router.post('/plans/cancel-renewal', asyncHandler(async (req, res) => {
  const store = await Store.findOne({ owner: req.user._id }).select('+paystackSubscriptionCode +paystackEmailToken')
  if (!store) throw new AppError(404, 'Seller store not found.')
  if (!store.planAutoRenew) throw new AppError(409, 'Automatic renewal is not enabled for your current plan.')
  if (!store.paystackSubscriptionCode || !store.paystackEmailToken) {
    throw new AppError(409, 'Subscription cancellation details are still syncing from Paystack. Please try again shortly.')
  }
  await paystackRequest('/subscription/disable', {
    method: 'POST',
    body: { code: store.paystackSubscriptionCode, token: store.paystackEmailToken },
  })
  store.planAutoRenew = false
  store.paystackEmailToken = ''
  await store.save()
  res.json({ cancelled: true, expiresAt: store.planExpiresAt })
}))

router.get('/store', asyncHandler(async (req, res) => {
  res.json({ store: await getSellerStore(req.user._id) })
}))

router.patch('/store', asyncHandler(async (req, res) => {
  const input = z.object({
    name: z.string().trim().min(2).max(100).optional(),
    description: z.string().trim().max(1000).optional(),
    city: z.string().trim().min(2).max(100).optional(),
    state: z.string().trim().min(2).max(100).optional(),
    pickupEnabled: z.boolean().optional(),
    sellerDeliveryEnabled: z.boolean().optional(),
    deliveryAreas: deliveryAreasInputSchema.optional(),
    accentColor: z.string().regex(/^#[\da-f]{6}$/i).optional(),
    coverImageUrl: z.string().url().max(2048).refine((value) => /^https?:\/\//i.test(value), 'Cover image URL must use HTTP or HTTPS.').or(z.literal('')).optional(),
    layoutStyle: z.enum(['classic', 'editorial', 'grid']).optional(),
    featuredListingIds: z.array(z.string().regex(/^[a-f\d]{24}$/i)).max(12).optional(),
  }).strict().parse(req.body)
  if (Object.keys(input).length === 0) throw new AppError(400, 'Provide at least one store field to update.')
  const store = await getSellerStore(req.user._id)
  if (input.deliveryAreas) input.deliveryAreas = normalizeDeliveryAreas(input.deliveryAreas)
  const nextDeliveryEnabled = input.sellerDeliveryEnabled ?? store.sellerDeliveryEnabled
  const nextDeliveryAreas = input.deliveryAreas ?? store.deliveryAreas
  if (nextDeliveryEnabled && !nextDeliveryAreas.length) {
    throw new AppError(400, 'Add at least one delivery area before enabling seller delivery.')
  }
  const features = await getSellerPlanFeatures(store)
  if (input.accentColor && !features.accentColor && input.accentColor.toLowerCase() !== '#66804c') {
    throw new AppError(403, 'Custom brand colors are not included in your seller plan.')
  }
  if (input.coverImageUrl && !features.coverImage) throw new AppError(403, 'A store cover image is not included in your seller plan.')
  if (input.layoutStyle && input.layoutStyle !== 'classic' && !features.customLayout) {
    throw new AppError(403, 'Advanced storefront layouts are not included in your seller plan.')
  }
  if (input.featuredListingIds && input.featuredListingIds.length > features.featuredListingsLimit) {
    throw new AppError(403, `Your seller plan allows up to ${features.featuredListingsLimit} featured menu items.`)
  }
  if (input.featuredListingIds?.length) {
    const activeListings = await Listing.countDocuments({
      _id: { $in: input.featuredListingIds },
      store: store._id,
      status: 'active',
    })
    if (activeListings !== input.featuredListingIds.length) {
      throw new AppError(400, 'Featured items must be active listings from your own store.')
    }
  }
  Object.assign(store, input)
  await store.save()
  res.json({ store })
}))

router.get('/listings', asyncHandler(async (req, res) => {
  const store = await getSellerStore(req.user._id)
  const items = await Listing.find({ store: store._id }).sort({ updatedAt: -1 })
  res.json({ items })
}))

router.post('/listings', asyncHandler(async (req, res) => {
  const input = listingInputSchema.parse(req.body)
  const store = await getSellerStore(req.user._id)
  if (store.status === 'rejected' || store.status === 'suspended') throw new AppError(403, 'This store cannot publish listings.')
  if (input.sellerDeliveryAvailable && (!store.sellerDeliveryEnabled || !store.deliveryAreas.length)) {
    throw new AppError(400, 'Enable seller delivery and add delivery areas in your store settings before using it on a listing.')
  }
  const listing = await Listing.create({ ...input, store: store._id, status: 'pending_review' })
  res.status(201).json({ item: listing })
}))

router.patch('/listings/:id', asyncHandler(async (req, res) => {
  const input = listingInputSchema.partial().strict().parse(req.body)
  if (Object.keys(input).length === 0) throw new AppError(400, 'Provide at least one listing field to update.')
  const store = await getSellerStore(req.user._id)
  if (input.sellerDeliveryAvailable && (!store.sellerDeliveryEnabled || !store.deliveryAreas.length)) {
    throw new AppError(400, 'Enable seller delivery and add delivery areas in your store settings before using it on a listing.')
  }
  const item = await Listing.findOneAndUpdate(
    { _id: req.params.id, store: store._id },
    { $set: { ...input, status: 'pending_review', reviewNote: '' } },
    { returnDocument: 'after', runValidators: true },
  )
  if (!item) throw new AppError(404, 'Listing not found.')
  res.json({ item })
}))

router.get('/orders', asyncHandler(async (req, res) => {
  const store = await getSellerStore(req.user._id)
  const items = await Order.find({ store: store._id })
    .populate('buyer', 'name')
    .sort({ createdAt: -1 })
    .limit(100)
  res.json({ items })
}))

router.patch('/orders/:id/status', asyncHandler(async (req, res) => {
  const input = z.object({
    action: z.enum(['accept', 'decline', 'preparing', 'ready', 'complete']),
    pickupLocation: z.string().trim().max(500).optional(),
    pickupWindow: z.string().trim().max(120).optional(),
    pickupInstructions: z.string().trim().max(1000).optional(),
  }).strict().parse(req.body)
  const store = await getSellerStore(req.user._id)
  const order = await Order.findOne({ _id: req.params.id, store: store._id })
  if (!order) throw new AppError(404, 'Order not found.')

  const transitions = {
    accept: { from: 'awaiting_seller', to: 'accepted' },
    preparing: { from: 'accepted', to: 'preparing' },
    ready: { from: 'preparing', to: 'ready' },
    complete: { from: 'ready', to: 'completed' },
  }

  if (input.action === 'decline') {
    if (order.status !== 'awaiting_seller') throw new AppError(409, 'Only orders awaiting seller acceptance can be declined.')
    if (!order.paystackTransactionId) throw new AppError(409, 'A verified payment is required before declining this order.')
    const declined = await Order.findOneAndUpdate(
      { _id: order._id, status: 'awaiting_seller', paymentStatus: 'paid' },
      { $set: { status: 'declined', paymentStatus: 'refund_pending' } },
      { returnDocument: 'after' },
    )
    if (!declined) throw new AppError(409, 'This order is already being declined or refunded.')
    await Promise.all(declined.items.map((item) => Listing.updateOne({ _id: item.listing }, { $inc: { quantity: item.quantity } })))
    const refund = await paystackRequest('/refund', {
      method: 'POST',
      body: {
        transaction: declined.paystackTransactionId,
        amount: declined.totalCents,
        merchant_note: `Order ${declined._id} declined by the seller.`,
      },
    })
    const updated = await Order.findOneAndUpdate(
      { _id: declined._id, paymentStatus: 'refund_pending' },
      { $set: { paymentStatus: refund.status === 'processed' ? 'refunded' : 'refund_pending' } },
      { returnDocument: 'after' },
    )
    return res.json({ order: updated || await Order.findById(declined._id) })
  }

  const transition = transitions[input.action]
  if (order.status !== transition.from) throw new AppError(409, `This order cannot move from ${order.status} to ${transition.to}.`)
  if (input.action === 'accept' && order.fulfillment === 'pickup') {
    Object.assign(order, parsePickupConfirmation(order.fulfillment, {
      pickupLocation: input.pickupLocation,
      pickupWindow: input.pickupWindow,
      pickupInstructions: input.pickupInstructions,
    }))
  }
  order.status = transition.to
  if (transition.to === 'completed') order.completedAt = new Date()
  await order.save()

  await AuditLog.create({
    actor: req.user._id,
    action: `order.${input.action}`,
    targetType: 'Order',
    targetId: order._id,
  })
  res.json({ order })
}))

router.get('/paystack/banks', asyncHandler(async (_req, res) => {
  const result = await paystackRequest('/bank?currency=NGN')
  res.json({ items: result.map(({ name, code }) => ({ name, code })) })
}))

router.post('/paystack/resolve-account', asyncHandler(async (req, res) => {
  const input = z.object({
    bankCode: z.string().trim().min(1).max(20),
    accountNumber: z.string().regex(/^\d{10}$/),
  }).strict().parse(req.body)
  const result = await paystackRequest(`/bank/resolve?account_number=${input.accountNumber}&bank_code=${encodeURIComponent(input.bankCode)}`)
  res.json({ accountName: result.account_name, accountNumber: result.account_number })
}))

router.post('/paystack/onboarding', asyncHandler(async (req, res) => {
  const input = z.object({
    bankCode: z.string().trim().min(1).max(20),
    accountNumber: z.string().regex(/^\d{10}$/),
  }).strict().parse(req.body)
  const store = await getSellerStore(req.user._id, false, true)
  if (store.status !== 'approved') throw new AppError(403, 'Your store must be approved before payment onboarding.')
  if (store.paystackTransferRecipientCode) throw new AppError(409, 'A payout account is already connected. Contact support to change it.')
  const verification = await paystackRequest(`/bank/resolve?account_number=${input.accountNumber}&bank_code=${encodeURIComponent(input.bankCode)}`)
  const recipient = await paystackRequest('/transferrecipient', {
    method: 'POST',
    body: {
      type: 'nuban',
      name: verification.account_name,
      account_number: verification.account_number,
      bank_code: input.bankCode,
      currency: 'NGN',
      description: `Savorly seller payout for ${store.name}`,
    },
  })
  if (!recipient.recipient_code) throw new AppError(502, 'Paystack did not return a valid payout recipient.')
  store.paystackTransferRecipientCode = recipient.recipient_code
  store.chargesEnabled = true
  store.payoutsEnabled = Boolean(recipient.active)
  await store.save()
  res.json({ connected: true, chargesEnabled: store.chargesEnabled, payoutsEnabled: store.payoutsEnabled })
}))

router.get('/paystack/status', asyncHandler(async (req, res) => {
  const store = await Store.findOne({ owner: req.user._id }).select('+paystackTransferRecipientCode')
  if (!store) throw new AppError(404, 'Seller store not found.')
  if (!store.paystackTransferRecipientCode) return res.json({ connected: false, chargesEnabled: false, payoutsEnabled: false })
  const recipient = await paystackRequest(`/transferrecipient/${encodeURIComponent(store.paystackTransferRecipientCode)}`)
  store.chargesEnabled = true
  store.payoutsEnabled = Boolean(recipient.active)
  await store.save()
  res.json({ connected: true, chargesEnabled: store.chargesEnabled, payoutsEnabled: store.payoutsEnabled })
}))

export default router
