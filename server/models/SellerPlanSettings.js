import mongoose from 'mongoose'

export const defaultSellerPlans = [
  {
    key: 'free',
    name: 'Free',
    priceKobo: 0,
    billingInterval: 'monthly',
    enabled: true,
    features: { accentColor: false, coverImage: false, customLayout: false, featuredListingsLimit: 0 },
  },
  {
    key: 'supper',
    name: 'Supper',
    priceKobo: 0,
    billingInterval: 'monthly',
    enabled: false,
    features: { accentColor: true, coverImage: false, customLayout: false, featuredListingsLimit: 0 },
  },
  {
    key: 'ultra',
    name: 'Ultra',
    priceKobo: 0,
    billingInterval: 'monthly',
    enabled: false,
    features: { accentColor: true, coverImage: true, customLayout: false, featuredListingsLimit: 3 },
  },
  {
    key: 'pro',
    name: 'Pro',
    priceKobo: 0,
    billingInterval: 'monthly',
    enabled: false,
    features: { accentColor: true, coverImage: true, customLayout: true, featuredListingsLimit: 6 },
  },
]

const planFeaturesSchema = new mongoose.Schema({
  accentColor: { type: Boolean, default: false },
  coverImage: { type: Boolean, default: false },
  customLayout: { type: Boolean, default: false },
  featuredListingsLimit: { type: Number, min: 0, max: 12, default: 0 },
}, { _id: false })

const sellerPlanSchema = new mongoose.Schema({
  key: { type: String, enum: ['free', 'supper', 'ultra', 'pro'], required: true },
  name: { type: String, required: true, trim: true, maxlength: 40 },
  priceKobo: { type: Number, min: 0, default: 0 },
  billingInterval: { type: String, enum: ['monthly', 'annually'], default: 'monthly' },
  enabled: { type: Boolean, default: false },
  paystackPlanCode: { type: String, default: '', select: false },
  features: { type: planFeaturesSchema, default: () => ({}) },
}, { _id: false })

const sellerPlanSettingsSchema = new mongoose.Schema({
  key: { type: String, default: 'seller-plans', unique: true },
  plans: { type: [sellerPlanSchema], default: () => defaultSellerPlans },
}, { timestamps: true })

export const SellerPlanSettings = mongoose.model('SellerPlanSettings', sellerPlanSettingsSchema)
