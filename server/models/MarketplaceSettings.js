import mongoose from 'mongoose'

const marketplaceSettingsSchema = new mongoose.Schema({
  key: { type: String, default: 'marketplace-contact', unique: true },
  supportEmail: { type: String, trim: true, lowercase: true, maxlength: 254, default: '' },
  supportPhone: { type: String, trim: true, maxlength: 30, default: '' },
}, { timestamps: true })

export const MarketplaceSettings = mongoose.model('MarketplaceSettings', marketplaceSettingsSchema)
