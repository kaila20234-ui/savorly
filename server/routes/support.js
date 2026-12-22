import { Router } from 'express'
import { z } from 'zod'
import { SupportTicket } from '../models/SupportTicket.js'
import { AppError, asyncHandler } from '../lib/errors.js'
import { authCookieName, requireAuth } from '../middleware/auth.js'

const router = Router()
const ticketInputSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  category: z.enum(['order', 'account', 'seller', 'payment', 'complaint', 'other']),
  message: z.string().trim().min(10).max(3000),
  orderReference: z.string().trim().max(100).default(''),
}).strict()

router.post('/', asyncHandler(async (req, res) => {
  const input = ticketInputSchema.parse(req.body)
  let user = null
  if (req.cookies[authCookieName]) {
    try {
      await new Promise((resolve, reject) => {
        requireAuth(req, res, (error) => error ? reject(error) : resolve())
      })
      user = req.user._id
    } catch (error) {
      if (!(error instanceof AppError) || error.status !== 401) throw error
    }
  }
  const ticket = await SupportTicket.create({ ...input, user })
  res.status(201).json({ ticketId: ticket.id, status: ticket.status })
}))

export default router
