import { Router } from 'express'
import { AppError, asyncHandler } from '../lib/errors.js'
import { expirePendingOrders } from '../lib/order-payments.js'
import { sendUpcomingSellerPlanExpiryNotices } from '../lib/seller-plan-reminders.js'
import { config } from '../config.js'

const router = Router()

router.get('/maintenance', asyncHandler(async (req, res) => {
  if (!config.cronSecret || req.get('Authorization') !== `Bearer ${config.cronSecret}`) {
    throw new AppError(401, 'Unauthorized.')
  }
  const [expiredOrders, sellerPlanNotices] = await Promise.all([
    expirePendingOrders(),
    sendUpcomingSellerPlanExpiryNotices(),
  ])
  res.json({ expiredOrders, sellerPlanNotices })
}))

export default router
