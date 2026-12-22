import { Router } from 'express'
import { MarketplaceSettings } from '../models/MarketplaceSettings.js'
import { asyncHandler } from '../lib/errors.js'

const router = Router()

router.get('/', asyncHandler(async (_req, res) => {
  const settings = await MarketplaceSettings.findOne({ key: 'marketplace-contact' }).select('supportEmail supportPhone')
  res.json({
    settings: {
      supportEmail: settings?.supportEmail || '',
      supportPhone: settings?.supportPhone || '',
    },
  })
}))

export default router
