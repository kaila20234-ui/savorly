import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import { Conversation } from '../models/Conversation.js'
import { ConversationMessage } from '../models/ConversationMessage.js'
import { Listing } from '../models/Listing.js'
import { Store } from '../models/Store.js'
import { User } from '../models/User.js'
import { AppError, asyncHandler } from '../lib/errors.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { acceptedOfferLifetimeMs, canStartNegotiationOffer, negotiationOfferLifetimeMs } from '../lib/negotiation.js'

const router = Router()
const writeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'You are sending messages too quickly. Try again later.' },
})
const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i)

router.use(requireAuth, requireRole('buyer', 'seller'))

function isParticipant(conversation, userId) {
  return conversation.buyer.equals(userId) || conversation.seller.equals(userId)
}

async function loadConversation(id, userId) {
  if (!objectIdSchema.safeParse(id).success) throw new AppError(404, 'Conversation not found.')
  const conversation = await Conversation.findById(id)
  if (!conversation || !isParticipant(conversation, userId)) throw new AppError(404, 'Conversation not found.')
  return conversation
}

async function populatedConversation(query) {
  return query
    .populate('buyer', 'name')
    .populate('seller', 'name')
    .populate('store', 'name slug city state sellerDeliveryEnabled pickupEnabled deliveryAreas')
    .populate('listing', 'name photoUrl priceCents quantity status pickupAvailable sellerDeliveryAvailable')
}

async function ensureListingAvailable(conversation) {
  const [listing, store, seller] = await Promise.all([
    Listing.findById(conversation.listing),
    Store.findById(conversation.store),
    User.findOne({ _id: conversation.seller, role: 'seller', status: 'active' }).select('_id'),
  ])
  if (!listing || listing.status !== 'active' || listing.quantity < 1
    || !store || store.status !== 'approved' || !seller) {
    throw new AppError(409, 'This listing is no longer available for negotiation.')
  }
  return listing
}

async function saveMessage(conversation, user, { kind, body, priceCents = null }) {
  const message = await ConversationMessage.create({
    conversation: conversation._id,
    sender: user._id,
    senderRole: user.role,
    kind,
    body,
    priceCents,
  })
  await Conversation.updateOne(
    { _id: conversation._id },
    { $set: { lastMessageAt: message.createdAt, lastMessageText: body || kind } },
  )
  await message.populate('sender', 'name')
  return message
}

router.get('/', asyncHandler(async (req, res) => {
  const query = req.user.role === 'buyer' ? { buyer: req.user._id } : { seller: req.user._id }
  const conversations = await populatedConversation(
    Conversation.find(query).sort({ lastMessageAt: -1 }).limit(100),
  )
  res.json({ items: conversations })
}))

router.post('/', writeLimiter, asyncHandler(async (req, res) => {
  if (req.user.role !== 'buyer') throw new AppError(403, 'Only buyers can start a seller conversation.')
  const input = z.object({ listingId: objectIdSchema }).strict().parse(req.body)
  const listing = await Listing.findOne({ _id: input.listingId, status: 'active', quantity: { $gt: 0 } })
    .populate('store', 'owner name status')
  if (!listing || listing.store.status !== 'approved') throw new AppError(404, 'This listing is not available.')
  const seller = await User.findOne({ _id: listing.store.owner, role: 'seller', status: 'active' }).select('_id')
  if (!seller) throw new AppError(404, 'This listing is not available.')

  let conversation
  try {
    conversation = await Conversation.findOneAndUpdate(
      { buyer: req.user._id, listing: listing._id },
      {
        $setOnInsert: {
          buyer: req.user._id,
          seller: seller._id,
          store: listing.store._id,
          listing: listing._id,
        },
      },
      { returnDocument: 'after', upsert: true, setDefaultsOnInsert: true, runValidators: true },
    )
  } catch (error) {
    if (error?.code !== 11000) throw error
    conversation = await Conversation.findOne({ buyer: req.user._id, listing: listing._id })
  }

  res.status(200).json({ conversation: await populatedConversation(Conversation.findById(conversation._id)) })
}))

router.get('/:id/messages', asyncHandler(async (req, res) => {
  const conversation = await loadConversation(req.params.id, req.user._id)
  const messages = await ConversationMessage.find({ conversation: conversation._id })
    .populate('sender', 'name')
    .sort({ createdAt: -1 })
    .limit(100)
  res.json({ items: messages.reverse() })
}))

router.post('/:id/messages', writeLimiter, asyncHandler(async (req, res) => {
  const input = z.object({ body: z.string().trim().min(1).max(1500) }).strict().parse(req.body)
  const conversation = await loadConversation(req.params.id, req.user._id)
  const message = await saveMessage(conversation, req.user, { kind: 'text', body: input.body })
  res.status(201).json({ message })
}))

router.post('/:id/offers', writeLimiter, asyncHandler(async (req, res) => {
  const input = z.object({ priceCents: z.number().int().min(50).max(100_000_000) }).strict().parse(req.body)
  const conversation = await loadConversation(req.params.id, req.user._id)
  const listing = await ensureListingAvailable(conversation)
  if (input.priceCents > listing.priceCents) throw new AppError(400, 'An offer cannot be higher than the listed price.')
  const now = new Date()
  if (!canStartNegotiationOffer(conversation.currentOffer, now)) {
    throw new AppError(409, 'Respond to the current offer or wait for it to expire before making another offer.')
  }
  const offerId = new Conversation()._id
  const updated = await Conversation.findOneAndUpdate(
    { _id: conversation._id, __v: conversation.__v },
    {
      $set: {
        currentOffer: {
          _id: offerId,
          status: 'pending',
          priceCents: input.priceCents,
          offeredBy: req.user._id,
          createdAt: now,
          expiresAt: new Date(now.getTime() + negotiationOfferLifetimeMs),
          acceptedAt: null,
          usedAt: null,
        },
        lastMessageAt: now,
        lastMessageText: 'Price offer submitted.',
      },
      $inc: { __v: 1 },
    },
    { returnDocument: 'after', runValidators: true },
  )
  if (!updated) throw new AppError(409, 'The conversation changed. Refresh and try again.')
  const message = await saveMessage(conversation, req.user, {
    kind: 'offer',
    body: 'Price offer submitted.',
    priceCents: input.priceCents,
  })
  res.status(201).json({ conversation: updated, message })
}))

router.post('/:id/offers/respond', writeLimiter, asyncHandler(async (req, res) => {
  const input = z.object({
    action: z.enum(['accept', 'counter', 'decline']),
    priceCents: z.number().int().min(50).max(100_000_000).optional(),
  }).strict().refine(
    ({ action, priceCents }) => action === 'counter' ? priceCents !== undefined : priceCents === undefined,
    'Only counteroffers require a price.',
  ).parse(req.body)
  const conversation = await loadConversation(req.params.id, req.user._id)
  const currentOffer = conversation.currentOffer
  const now = new Date()
  if (!currentOffer || currentOffer.status !== 'pending' || currentOffer.expiresAt <= now) {
    throw new AppError(409, 'This offer has expired or is no longer available.')
  }
  if (currentOffer.offeredBy.equals(req.user._id)) throw new AppError(403, 'You cannot respond to your own offer.')

  let nextOffer
  let kind
  let body
  if (input.action === 'decline') {
    nextOffer = { status: 'declined' }
    kind = 'offer_declined'
    body = 'The offer was declined.'
  } else {
    const listing = await ensureListingAvailable(conversation)
    if (input.action === 'accept') {
      if (currentOffer.priceCents > listing.priceCents) {
        throw new AppError(409, 'The listed price has changed. Make a new offer at or below the current price.')
      }
      nextOffer = {
        status: 'accepted',
        acceptedAt: now,
        expiresAt: new Date(now.getTime() + acceptedOfferLifetimeMs),
      }
      kind = 'offer_accepted'
      body = 'The offer was accepted.'
    } else {
      if (input.priceCents > listing.priceCents) throw new AppError(400, 'A counteroffer cannot be higher than the listed price.')
      nextOffer = {
        _id: new Conversation()._id,
        status: 'pending',
        priceCents: input.priceCents,
        offeredBy: req.user._id,
        createdAt: now,
        expiresAt: new Date(now.getTime() + negotiationOfferLifetimeMs),
        acceptedAt: null,
        usedAt: null,
      }
      kind = 'offer'
      body = 'Counteroffer submitted.'
    }
  }

  const update = input.action === 'accept'
    ? { $set: { 'currentOffer.status': nextOffer.status, 'currentOffer.acceptedAt': nextOffer.acceptedAt, 'currentOffer.expiresAt': nextOffer.expiresAt } }
    : { $set: { currentOffer: nextOffer } }
  update.$set.lastMessageAt = now
  update.$set.lastMessageText = body
  update.$inc = { __v: 1 }
  const updated = await Conversation.findOneAndUpdate(
    {
      _id: conversation._id,
      __v: conversation.__v,
      'currentOffer._id': currentOffer._id,
      'currentOffer.status': 'pending',
      'currentOffer.expiresAt': { $gt: now },
      'currentOffer.offeredBy': { $ne: req.user._id },
    },
    update,
    { returnDocument: 'after', runValidators: true },
  )
  if (!updated) throw new AppError(409, 'The offer changed. Refresh the conversation and try again.')
  const message = await saveMessage(conversation, req.user, {
    kind,
    body,
    priceCents: input.action === 'counter' ? input.priceCents : currentOffer.priceCents,
  })
  res.json({ conversation: updated, message })
}))

export default router
