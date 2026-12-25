import express, { Router } from 'express'
import bcrypt from 'bcryptjs'
import { randomUUID } from 'node:crypto'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import { User } from '../models/User.js'
import { Store } from '../models/Store.js'
import { AppError, asyncHandler } from '../lib/errors.js'
import { authCookieName, clearSessionCookie, requireAuth, setSessionCookie } from '../middleware/auth.js'
import { MAX_PROFILE_IMAGE_BYTES, normalizeProfileImage } from '../lib/profile-image.js'
import { deleteImage, downloadAuthenticatedImage, uploadImage } from '../services/cloudinary.js'

const router = Router()
const registrationSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  password: z.string().min(12).max(128),
  role: z.enum(['buyer', 'seller']).default('buyer'),
  store: z.object({
    name: z.string().trim().min(2).max(100),
    description: z.string().trim().max(1000).default(''),
    city: z.string().trim().min(2).max(100),
    state: z.string().trim().min(2).max(100),
    sellerDeliveryEnabled: z.boolean().default(false),
  }).optional(),
})
const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
  role: z.enum(['buyer', 'seller', 'admin', 'manager']).optional(),
})
const profileImageLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many profile photo updates. Try again later.' },
})
const passwordChangeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many password change attempts. Try again later.' },
})

function slugify(value) {
  const slug = value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return `${slug || 'local-kitchen'}-${randomUUID().slice(0, 8)}`
}

function publicUser(user, store) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    deliveryAddress: user.role === 'buyer' ? user.deliveryAddress || '' : undefined,
    store,
    createdAt: user.createdAt,
    profileImageUrl: user.hasProfileImage ? '/api/auth/me/profile-image' : '',
  }
}

router.post('/register', asyncHandler(async (req, res) => {
  const input = registrationSchema.parse(req.body)
  if (input.role === 'seller' && !input.store) throw new AppError(400, 'Seller registration requires store details.')
  if (input.role === 'buyer' && input.store) throw new AppError(400, 'Store details are only valid for seller registration.')

  const user = await User.create({
    name: input.name,
    email: input.email,
    passwordHash: await bcrypt.hash(input.password, 12),
    role: input.role,
  })

  let store = null
  if (input.role === 'seller') {
    try {
      store = await Store.create({
        owner: user._id,
        name: input.store.name,
        slug: slugify(input.store.name),
        description: input.store.description,
        city: input.store.city,
        state: input.store.state,
        sellerDeliveryEnabled: input.store.sellerDeliveryEnabled,
      })
    } catch (error) {
      await User.deleteOne({ _id: user._id })
      throw error
    }
  }

  setSessionCookie(res, user._id)
  res.status(201).json({ user: publicUser(user, store) })
}))

router.post('/login', asyncHandler(async (req, res) => {
  const input = loginSchema.parse(req.body)
  const user = await User.findOne({ email: input.email.toLowerCase() }).select('+passwordHash')
  const validPassword = user ? await bcrypt.compare(input.password, user.passwordHash) : false
  if (!user || !validPassword || user.status !== 'active' || (input.role && user.role !== input.role) || (!input.role && user.role === 'manager')) {
    throw new AppError(401, 'Invalid email or password for this account type.')
  }

  const store = user.role === 'seller' ? await Store.findOne({ owner: user._id }) : null
  setSessionCookie(res, user._id)
  res.json({ user: publicUser(user, store) })
}))

router.post('/logout', (_req, res) => {
  clearSessionCookie(res)
  res.status(204).end()
})

router.get('/me', (req, res, next) => {
  if (!req.cookies[authCookieName]) return res.json({ user: null })
  return requireAuth(req, res, next)
}, asyncHandler(async (req, res) => {
  const store = req.user.role === 'seller' ? await Store.findOne({ owner: req.user._id }) : null
  res.json({ user: publicUser(req.user, store) })
}))

router.patch('/me', requireAuth, asyncHandler(async (req, res) => {
  const input = z.object({
    name: z.string().trim().min(2).max(100),
    deliveryAddress: z.string().trim().max(500).refine((address) => !address || address.length >= 8).optional(),
  }).strict().parse(req.body)
  if (input.deliveryAddress !== undefined && req.user.role !== 'buyer') {
    throw new AppError(403, 'Only buyer accounts can save a delivery address.')
  }
  req.user.name = input.name
  if (input.deliveryAddress !== undefined) req.user.deliveryAddress = input.deliveryAddress
  await req.user.save()
  const store = req.user.role === 'seller' ? await Store.findOne({ owner: req.user._id }) : null
  res.json({ user: publicUser(req.user, store) })
}))

router.patch('/me/password', requireAuth, passwordChangeLimiter, asyncHandler(async (req, res) => {
  const input = z.object({
    currentPassword: z.string().min(1).max(128),
    newPassword: z.string().min(12).max(128),
  }).strict().parse(req.body)
  const user = await User.findById(req.user._id).select('+passwordHash')
  if (!user) throw new AppError(401, 'Sign in again before changing your password.')
  if (!await bcrypt.compare(input.currentPassword, user.passwordHash)) {
    throw new AppError(400, 'Your current password is incorrect.')
  }
  if (await bcrypt.compare(input.newPassword, user.passwordHash)) {
    throw new AppError(400, 'Choose a new password you have not used for this account.')
  }
  user.passwordHash = await bcrypt.hash(input.newPassword, 12)
  await user.save()
  res.json({ message: 'Password updated.' })
}))

router.get('/me/profile-image', requireAuth, asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+profileImage +profileImagePublicId')
  if (!user?.profileImage && !user?.profileImagePublicId) {
    throw new AppError(404, 'No profile photo has been uploaded.')
  }
  const image = user.profileImagePublicId
    ? await downloadAuthenticatedImage(user.profileImagePublicId)
    : user.profileImage

  res.set({
    'Cache-Control': 'private, no-store, max-age=0',
    'Content-Disposition': 'inline; filename="profile.webp"',
    'Content-Type': 'image/webp',
    'X-Content-Type-Options': 'nosniff',
  })
  res.send(image)
}))

router.put(
  '/me/profile-image',
  requireAuth,
  profileImageLimiter,
  express.raw({ type: 'application/octet-stream', limit: MAX_PROFILE_IMAGE_BYTES }),
  asyncHandler(async (req, res) => {
    const extension = req.get('X-Profile-Image-Extension')?.toLowerCase() || ''
    const contentType = req.get('X-Profile-Image-Type')?.toLowerCase() || ''
    const image = await normalizeProfileImage(req.body, extension, contentType)
    const uploaded = await uploadImage(image, {
      folder: 'savorly/profiles',
      publicId: `user-${req.user._id}`,
      deliveryType: 'authenticated',
    })
    await User.updateOne(
      { _id: req.user._id },
      {
        $set: {
          profileImagePublicId: uploaded.publicId,
          hasProfileImage: true,
        },
        $unset: { profileImage: 1, profileImageUrl: 1 },
      },
    )
    req.user.hasProfileImage = true
    res.json({ user: publicUser(req.user, null) })
  }),
)

router.delete('/me/profile-image', requireAuth, profileImageLimiter, asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+profileImagePublicId')
  if (user?.profileImagePublicId) await deleteImage(user.profileImagePublicId, 'authenticated')
  await User.updateOne(
    { _id: req.user._id },
    {
      $unset: { profileImage: 1, profileImageUrl: 1, profileImagePublicId: 1 },
      $set: { hasProfileImage: false },
    },
  )
  req.user.hasProfileImage = false
  res.json({ user: publicUser(req.user, null) })
}))

export default router
