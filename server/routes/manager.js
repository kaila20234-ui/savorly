import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { AuditLog } from '../models/AuditLog.js'
import { User } from '../models/User.js'
import { AppError, asyncHandler } from '../lib/errors.js'
import { requireAuth, requireRole } from '../middleware/auth.js'

const router = Router()
router.use(requireAuth, requireRole('manager'))

router.get('/admins', asyncHandler(async (req, res) => {
  const query = z.object({
    q: z.string().trim().max(100).default(''),
    status: z.enum(['active', 'suspended', 'all']).default('all'),
  }).parse(req.query)
  const filter = { role: 'admin' }
  if (query.status !== 'all') filter.status = query.status
  if (query.q) {
    const escaped = query.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    filter.$or = [
      { name: { $regex: escaped, $options: 'i' } },
      { email: { $regex: escaped, $options: 'i' } },
    ]
  }
  const [items, active, suspended] = await Promise.all([
    User.find(filter).select('name email role status createdAt').sort({ createdAt: -1 }).limit(500),
    User.countDocuments({ role: 'admin', status: 'active' }),
    User.countDocuments({ role: 'admin', status: 'suspended' }),
  ])
  res.json({ items, totals: { active, suspended } })
}))

router.post('/admins', asyncHandler(async (req, res) => {
  const input = z.object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().email().max(254),
    password: z.string().min(12).max(128),
  }).strict().parse(req.body)
  const email = input.email.toLowerCase()
  if (await User.exists({ email })) throw new AppError(409, 'An account already uses this email address.')

  const admin = await User.create({
    name: input.name,
    email,
    passwordHash: await bcrypt.hash(input.password, 12),
    role: 'admin',
  })
  await AuditLog.create({
    actor: req.user._id,
    action: 'manager.admin_created',
    targetType: 'User',
    targetId: admin._id,
    note: `${admin.name} <${admin.email}>`,
  })
  res.status(201).json({
    admin: { id: admin.id, name: admin.name, email: admin.email, role: admin.role, status: admin.status, createdAt: admin.createdAt },
  })
}))

router.patch('/admins/:id', asyncHandler(async (req, res) => {
  const input = z.object({ status: z.enum(['active', 'suspended']) }).strict().parse(req.body)
  const admin = await User.findOne({ _id: req.params.id, role: 'admin' })
  if (!admin) throw new AppError(404, 'Admin account not found.')
  if (admin.status === input.status) throw new AppError(409, `This admin account is already ${input.status}.`)

  admin.status = input.status
  await admin.save()
  await AuditLog.create({
    actor: req.user._id,
    action: `manager.admin_${input.status === 'active' ? 'reactivated' : 'suspended'}`,
    targetType: 'User',
    targetId: admin._id,
    note: `${admin.name} <${admin.email}>`,
  })
  res.json({ admin: { id: admin.id, name: admin.name, email: admin.email, role: admin.role, status: admin.status, createdAt: admin.createdAt } })
}))

router.delete('/admins/:id', asyncHandler(async (req, res) => {
  const admin = await User.findOne({ _id: req.params.id, role: 'admin' }).select('name email')
  if (!admin) throw new AppError(404, 'Admin account not found.')
  await User.deleteOne({ _id: admin._id, role: 'admin' })
  await AuditLog.create({
    actor: req.user._id,
    action: 'manager.admin_deleted',
    targetType: 'User',
    targetId: admin._id,
    note: `${admin.name} <${admin.email}>`,
  })
  res.status(204).end()
}))

router.get('/audit', asyncHandler(async (req, res) => {
  const query = z.object({
    limit: z.coerce.number().int().min(1).max(100).default(50),
  }).parse(req.query)
  const items = await AuditLog.find({ action: /^manager\.admin_/ })
    .populate('actor', 'name email')
    .sort({ createdAt: -1 })
    .limit(query.limit)
  res.json({ items })
}))

export default router
