import { Router } from 'express'
import { Listing } from '../models/Listing.js'
import { Store } from '../models/Store.js'
import { User } from '../models/User.js'
import { SellerPlanSettings, defaultSellerPlans } from '../models/SellerPlanSettings.js'
import { AppError, asyncHandler } from '../lib/errors.js'
import { deliveryAreaKey, deliveryAreaLabel, isDeliveryAreaKey } from '../lib/delivery-areas.js'

const router = Router()

async function applyStorefrontFeatures(items) {
  const settings = await SellerPlanSettings.findOne({ key: 'seller-plans' })
  const plans = settings?.plans || defaultSellerPlans
  const freeFeatures = plans.find((plan) => plan.key === 'free')?.features || defaultSellerPlans[0].features
  return items.map((item) => {
    const listing = item.toObject()
    const store = listing.store
    const expired = store.planTier !== 'free' && store.planExpiresAt && store.planExpiresAt <= new Date()
    const planKey = expired ? 'free' : store.planTier || 'free'
    const features = plans.find((plan) => plan.key === planKey)?.features || freeFeatures
    listing.store = {
      ...store,
      accentColor: features.accentColor ? store.accentColor : '#66804c',
      coverImageUrl: features.coverImage ? store.coverImageUrl : '',
      layoutStyle: features.customLayout ? store.layoutStyle : 'classic',
    }
    listing.isFeatured = Boolean(features.featuredListingsLimit > 0
      && store.featuredListingIds?.slice(0, features.featuredListingsLimit).some((id) => id.toString() === listing._id.toString()))
    return listing
  })
}

router.get('/', asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1)
  const limit = Math.min(48, Math.max(1, Number.parseInt(req.query.limit, 10) || 24))
  const filter = { status: 'active', quantity: { $gt: 0 } }
  const activeSellerIds = await User.find({ role: 'seller', status: 'active' }).distinct('_id')
  const storeIds = await Store.find({ status: 'approved', owner: { $in: activeSellerIds } }).distinct('_id')
  filter.store = { $in: storeIds }
  if (req.query.deliveryArea !== undefined) {
    if (!isDeliveryAreaKey(req.query.deliveryArea)) throw new AppError(400, 'Choose a valid delivery area.')
    const deliveryStoreIds = await Store.find({
      status: 'approved',
      owner: { $in: activeSellerIds },
      sellerDeliveryEnabled: true,
      'deliveryAreas.key': req.query.deliveryArea,
    }).distinct('_id')
    filter.store = { $in: deliveryStoreIds }
    filter.sellerDeliveryAvailable = true
  }
  if (typeof req.query.category === 'string' && req.query.category.trim()) filter.category = req.query.category.trim()
  if (typeof req.query.q === 'string' && req.query.q.trim()) {
    const query = req.query.q.trim().slice(0, 80)
    filter.$text = { $search: query }
  }

  const [items, total] = await Promise.all([
    Listing.find(filter)
      .populate('store', 'name slug city planTier planExpiresAt planAutoRenew accentColor coverImageUrl layoutStyle featuredListingIds sellerDeliveryEnabled deliveryAreas')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Listing.countDocuments(filter),
  ])
  res.json({ items: await applyStorefrontFeatures(items), page, limit, total })
}))

router.get('/delivery-areas', asyncHandler(async (_req, res) => {
  const activeSellerIds = await User.find({ role: 'seller', status: 'active' }).distinct('_id')
  const storesWithDeliverableListings = await Listing.distinct('store', {
    status: 'active',
    quantity: { $gt: 0 },
    sellerDeliveryAvailable: true,
  })
  const stores = await Store.find({
    status: 'approved',
    owner: { $in: activeSellerIds },
    _id: { $in: storesWithDeliverableListings },
    sellerDeliveryEnabled: true,
    'deliveryAreas.0': { $exists: true },
  }).select('deliveryAreas')
  const areas = new Map()
  for (const store of stores) {
    for (const area of store.deliveryAreas) {
      const key = area.key || deliveryAreaKey(area)
      areas.set(key, { key, state: area.state, city: area.city, area: area.area, label: deliveryAreaLabel(area) })
    }
  }
  res.json({ items: [...areas.values()].sort((left, right) => left.label.localeCompare(right.label)) })
}))

router.get('/:id', asyncHandler(async (req, res) => {
  const listing = await Listing.findOne({ _id: req.params.id, status: 'active', quantity: { $gt: 0 } })
    .populate('store', 'owner name slug description city state status planTier planExpiresAt planAutoRenew accentColor coverImageUrl layoutStyle featuredListingIds pickupEnabled sellerDeliveryEnabled deliveryAreas')
  if (!listing || listing.store.status !== 'approved') throw new AppError(404, 'Food listing not found.')
  const activeSeller = await User.exists({ _id: listing.store.owner, role: 'seller', status: 'active' })
  if (!activeSeller) throw new AppError(404, 'Food listing not found.')
  const [item] = await applyStorefrontFeatures([listing])
  res.json({ item })
}))

export default router
