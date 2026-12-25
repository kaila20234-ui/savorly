import express from 'express'
import cookieParser from 'cookie-parser'
import helmet from 'helmet'
import { rateLimit } from 'express-rate-limit'
import mongoose from 'mongoose'
import { errorHandler, notFound } from './lib/errors.js'
import authRoutes from './routes/auth.js'
import listingRoutes from './routes/listings.js'
import sellerRoutes from './routes/seller.js'
import orderRoutes from './routes/orders.js'
import adminRoutes from './routes/admin.js'
import managerRoutes from './routes/manager.js'
import paystackWebhookRoutes from './routes/paystack-webhook.js'
import supportRoutes from './routes/support.js'
import conversationRoutes from './routes/conversations.js'
import marketplaceSettingsRoutes from './routes/marketplace-settings.js'
import cronRoutes from './routes/cron.js'

const app = express()
if (process.env.VERCEL === '1') app.set('trust proxy', 1)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Try again later.' },
})
const supportLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many support requests. Try again later.' },
})

app.disable('x-powered-by')
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      imgSrc: ["'self'", 'data:', 'https://res.cloudinary.com'],
    },
  },
}))
app.use(cookieParser())
app.get('/api/health', (_req, res) => {
  const ready = mongoose.connection.readyState === 1
  res.status(ready ? 200 : 503).json({ status: ready ? 'ok' : 'unavailable' })
})

app.use('/api/webhooks/paystack', express.raw({ type: 'application/json', limit: '1mb' }), paystackWebhookRoutes)
app.use(express.json({ limit: '1mb' }))
app.use('/api/support', supportLimiter, supportRoutes)
app.use('/api/auth/register', authLimiter)
app.use('/api/auth/login', authLimiter)
app.use('/api/auth', authRoutes)
app.use('/api/listings', listingRoutes)
app.use('/api/seller', sellerRoutes)
app.use('/api/orders', orderRoutes)
app.use('/api/conversations', conversationRoutes)
app.use('/api/marketplace-settings', marketplaceSettingsRoutes)
app.use('/api/cron', cronRoutes)
app.use('/api/admin', adminRoutes)
app.use('/api/manager', managerRoutes)
app.use(notFound)
app.use(errorHandler)

export default app
