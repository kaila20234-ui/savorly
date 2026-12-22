import { Router } from 'express'
import { z } from 'zod'
import { AuditLog } from '../models/AuditLog.js'
import { Listing } from '../models/Listing.js'
import { Order } from '../models/Order.js'
import { Store } from '../models/Store.js'
import { SupportTicket } from '../models/SupportTicket.js'
import { User } from '../models/User.js'
import { SellerPlanSettings, defaultSellerPlans } from '../models/SellerPlanSettings.js'
import { MarketplaceSettings } from '../models/MarketplaceSettings.js'
import { AppError, asyncHandler } from '../lib/errors.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { sendSupportReply } from '../services/email.js'
import { config } from '../config.js'

const router = Router()
router.use(requireAuth, requireRole('admin'))

router.get('/summary', asyncHandler(async (_req, res) => {
  const [listings, buyers, sellers] = await Promise.all([
    Listing.countDocuments({}),
    User.countDocuments({ role: 'buyer' }),
    User.countDocuments({ role: 'seller' }),
  ])
  res.json({ totals: { listings, buyers, sellers } })
}))

async function getSellerPlanSettings(includePaystackCodes = false) {
  const query = SellerPlanSettings.findOneAndUpdate(
    { key: 'seller-plans' },
    { $setOnInsert: { plans: defaultSellerPlans } },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
  )
  return includePaystackCodes ? query.select('+plans.paystackPlanCode') : query
}

function publicSellerPlan(plan) {
  return {
    key: plan.key,
    name: plan.name,
    priceKobo: plan.priceKobo,
    billingInterval: plan.billingInterval,
    enabled: plan.enabled,
    features: plan.features,
  }
}

router.get('/buyers', asyncHandler(async (req, res) => {
  const query = z.object({
    q: z.string().trim().max(100).default(''),
    status: z.enum(['active', 'suspended', 'all']).default('all'),
  }).parse(req.query)
  const filter = { role: 'buyer' }
  if (query.status !== 'all') filter.status = query.status
  if (query.q) {
    const escaped = query.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    filter.$or = [
      { name: { $regex: escaped, $options: 'i' } },
      { email: { $regex: escaped, $options: 'i' } },
    ]
  }
  const items = await User.find(filter).select('name email status createdAt').sort({ createdAt: -1 }).limit(200)
  res.json({ items })
}))

router.patch('/buyers/:id', asyncHandler(async (req, res) => {
  const input = z.object({ status: z.enum(['active', 'suspended']) }).strict().parse(req.body)
  const buyer = await User.findOneAndUpdate(
    { _id: req.params.id, role: 'buyer' },
    { $set: { status: input.status } },
    { returnDocument: 'after', runValidators: true },
  ).select('name email status createdAt')
  if (!buyer) throw new AppError(404, 'Buyer account not found.')
  await AuditLog.create({
    actor: req.user._id,
    action: `buyer.${input.status}`,
    targetType: 'User',
    targetId: buyer._id,
  })
  res.json({ buyer })
}))

router.get('/seller-plans', asyncHandler(async (_req, res) => {
  const settings = await getSellerPlanSettings()
  res.json({ plans: settings.plans.map(publicSellerPlan) })
}))

router.put('/seller-plans', asyncHandler(async (req, res) => {
  const planSchema = z.object({
    key: z.enum(['free', 'supper', 'ultra', 'pro']),
    name: z.string().trim().min(2).max(40),
    priceKobo: z.number().int().min(0).max(100000000),
    billingInterval: z.enum(['monthly', 'annually']),
    enabled: z.boolean(),
    features: z.object({
      accentColor: z.boolean(),
      coverImage: z.boolean(),
      customLayout: z.boolean(),
      featuredListingsLimit: z.number().int().min(0).max(12),
    }).strict(),
  }).strict()
  const input = z.object({ plans: z.array(planSchema).length(4) }).strict().parse(req.body)
  const keys = input.plans.map((plan) => plan.key)
  if (new Set(keys).size !== 4 || !['free', 'supper', 'ultra', 'pro'].every((key) => keys.includes(key))) {
    throw new AppError(400, 'Configure each seller plan exactly once.')
  }
  const free = input.plans.find((plan) => plan.key === 'free')
  if (free.priceKobo !== 0 || !free.enabled) throw new AppError(400, 'The Free seller plan must remain enabled and cost nothing.')
  if (input.plans.some((plan) => plan.key !== 'free' && plan.enabled && plan.priceKobo < 5000)) {
    throw new AppError(400, 'Enabled paid plans must be priced at least NGN 50.')
  }

  const settings = await getSellerPlanSettings(true)
  settings.plans = input.plans.map((plan) => {
    const previous = settings.plans.find((item) => item.key === plan.key)
    const sameProviderPlan = previous
      && previous.priceKobo === plan.priceKobo
      && previous.billingInterval === plan.billingInterval
    return { ...plan, paystackPlanCode: sameProviderPlan ? previous.paystackPlanCode : '' }
  })
  await settings.save()
  await AuditLog.create({
    actor: req.user._id,
    action: 'seller_plans.updated',
    targetType: 'SellerPlanSettings',
    targetId: settings._id,
  })
  res.json({ plans: settings.plans.map(publicSellerPlan) })
}))

router.get('/settings', asyncHandler(async (_req, res) => {
  const settings = await MarketplaceSettings.findOneAndUpdate(
    { key: 'marketplace-contact' },
    { $setOnInsert: { supportEmail: '', supportPhone: '' } },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
  )
  res.json({ settings: { supportEmail: settings.supportEmail, supportPhone: settings.supportPhone } })
}))

router.put('/settings', asyncHandler(async (req, res) => {
  const input = z.object({
    supportEmail: z.union([z.literal(''), z.string().trim().email().max(254)]).transform((email) => email.toLowerCase()),
    supportPhone: z.string().trim().max(30).regex(/^$|^[0-9+() -]{7,30}$/),
  }).strict().parse(req.body)
  const settings = await MarketplaceSettings.findOneAndUpdate(
    { key: 'marketplace-contact' },
    { $set: input },
    { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true },
  )
  await AuditLog.create({
    actor: req.user._id,
    action: 'marketplace_settings.updated',
    targetType: 'MarketplaceSettings',
    targetId: settings._id,
  })
  res.json({ settings: { supportEmail: settings.supportEmail, supportPhone: settings.supportPhone } })
}))

router.get('/seller-applications', asyncHandler(async (req, res) => {
  const status = z.enum(['pending_review', 'approved', 'rejected', 'suspended']).default('pending_review').parse(req.query.status)
  const items = await Store.find({ status }).populate('owner', 'name email').sort({ createdAt: 1 })
  res.json({ items })
}))

router.patch('/seller-applications/:id', asyncHandler(async (req, res) => {
  const input = z.object({
    status: z.enum(['approved', 'rejected']),
    note: z.string().trim().max(500).default(''),
  }).parse(req.body)
  const store = await Store.findByIdAndUpdate(
    req.params.id,
    { $set: { status: input.status, reviewNote: input.note } },
    { returnDocument: 'after', runValidators: true },
  )
  if (!store) throw new AppError(404, 'Seller application not found.')
  await AuditLog.create({ actor: req.user._id, action: `seller.${input.status}`, targetType: 'Store', targetId: store._id, note: input.note })
  res.json({ store })
}))

router.get('/sellers', asyncHandler(async (_req, res) => {
  const items = await Store.find({ status: { $in: ['approved', 'suspended'] } })
    .populate('owner', 'name email status createdAt')
    .sort({ updatedAt: -1 })
    .limit(500)
  res.json({ items })
}))

router.patch('/sellers/:id', asyncHandler(async (req, res) => {
  const input = z.object({
    action: z.enum(['suspend_store', 'restore_store', 'suspend_account', 'restore_account']),
  }).strict().parse(req.body)
  const store = await Store.findById(req.params.id)
  if (!store) throw new AppError(404, 'Seller store not found.')
  const owner = await User.findOne({ _id: store.owner, role: 'seller' })
  if (!owner) throw new AppError(404, 'Seller account not found.')

  if (input.action === 'suspend_store' || input.action === 'restore_store') {
    const nextStatus = input.action === 'suspend_store' ? 'suspended' : 'approved'
    if (input.action === 'suspend_store' && store.status !== 'approved') {
      throw new AppError(409, 'Only an approved seller store can be suspended.')
    }
    if (input.action === 'restore_store' && store.status !== 'suspended') {
      throw new AppError(409, 'Only a suspended seller store can be restored.')
    }
    store.status = nextStatus
    await store.save()
  } else {
    const nextStatus = input.action === 'suspend_account' ? 'suspended' : 'active'
    if (owner.status === nextStatus) throw new AppError(409, `The seller account is already ${nextStatus}.`)
    owner.status = nextStatus
    await owner.save()
  }

  await AuditLog.create({
    actor: req.user._id,
    action: `seller.${input.action}`,
    targetType: input.action.endsWith('_account') ? 'User' : 'Store',
    targetId: input.action.endsWith('_account') ? owner._id : store._id,
  })
  res.json({
    store,
    seller: { id: owner.id, name: owner.name, email: owner.email, status: owner.status },
  })
}))

router.get('/listings', asyncHandler(async (req, res) => {
  const query = z.object({
    status: z.enum(['pending_review', 'active', 'rejected', 'paused', 'all']).default('pending_review'),
    q: z.string().trim().max(100).default(''),
    page: z.coerce.number().int().min(1).max(10000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(25),
  }).parse(req.query)
  const filter = query.status === 'all' ? {} : { status: query.status }
  if (query.q) {
    const escaped = query.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    filter.$or = [
      { name: { $regex: escaped, $options: 'i' } },
      { category: { $regex: escaped, $options: 'i' } },
    ]
  }
  const paginated = req.query.page !== undefined || req.query.limit !== undefined || query.status === 'all'
  const itemsQuery = Listing.find(filter)
    .populate('store', 'name city state')
    .sort({ createdAt: query.status === 'pending_review' ? 1 : -1 })
  if (paginated) itemsQuery.skip((query.page - 1) * query.limit).limit(query.limit)
  const [items, total] = await Promise.all([
    itemsQuery,
    Listing.countDocuments(filter),
  ])
  res.json({ items, total, page: query.page, limit: query.limit, pages: Math.ceil(total / query.limit) })
}))

router.patch('/listings/:id', asyncHandler(async (req, res) => {
  const input = z.object({ status: z.enum(['active', 'rejected']), note: z.string().trim().max(500).default('') }).parse(req.body)
  const listing = await Listing.findById(req.params.id).populate('store')
  if (!listing) throw new AppError(404, 'Listing not found.')
  if (input.status === 'active' && listing.store.status !== 'approved') {
    throw new AppError(409, 'Approve the seller before approving their listings.')
  }
  listing.status = input.status
  listing.reviewNote = input.note
  await listing.save()
  await AuditLog.create({ actor: req.user._id, action: `listing.${input.status}`, targetType: 'Listing', targetId: listing._id, note: input.note })
  res.json({ item: listing })
}))

router.get('/orders', asyncHandler(async (req, res) => {
  const items = await Order.find({ status: { $in: ['needs_support', 'declined', 'cancelled'] } })
    .populate('buyer', 'name email')
    .populate('store', 'name')
    .sort({ updatedAt: -1 })
    .limit(100)
  res.json({ items })
}))

router.get('/support', asyncHandler(async (req, res) => {
  const status = z.enum(['open', 'in_progress', 'resolved', 'all']).default('open').parse(req.query.status)
  const query = status === 'all' ? {} : { status }
  const items = await SupportTicket.find(query)
    .populate('user', 'name role')
    .sort({ createdAt: -1 })
    .limit(200)
  res.json({ items, emailEnabled: config.supportEmailEnabled })
}))

router.patch('/support/:id', asyncHandler(async (req, res) => {
  const input = z.object({
    status: z.enum(['open', 'in_progress', 'resolved']),
    adminReply: z.string().trim().max(3000).default(''),
  }).strict().parse(req.body)
  const ticket = await SupportTicket.findById(req.params.id)
  if (!ticket) throw new AppError(404, 'Support request not found.')
  const replyChanged = Boolean(input.adminReply && input.adminReply !== ticket.adminReply)
  ticket.status = input.status
  ticket.adminReply = input.adminReply
  if (replyChanged) ticket.emailStatus = config.supportEmailEnabled ? 'failed' : 'not_configured'
  await ticket.save()
  if (replyChanged && config.supportEmailEnabled) {
    try {
      await sendSupportReply(ticket)
      ticket.emailStatus = 'sent'
    } catch (error) {
      console.error(`Failed to email support reply for ticket ${ticket.id}.`, error)
    }
    await ticket.save()
  }
  await AuditLog.create({
    actor: req.user._id,
    action: `support.${input.status}`,
    targetType: 'SupportTicket',
    targetId: ticket._id,
  })
  res.json({ ticket, emailEnabled: config.supportEmailEnabled })
}))

export default router
