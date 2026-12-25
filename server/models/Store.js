import mongoose from 'mongoose'

const deliveryAreaSchema = new mongoose.Schema(
  {
    state: { type: String, required: true, trim: true, maxlength: 80 },
    city: { type: String, required: true, trim: true, maxlength: 80 },
    area: { type: String, required: true, trim: true, maxlength: 80 },
    key: { type: String, required: true, trim: true, maxlength: 250 },
    deliveryFeeCents: { type: Number, required: true, min: 0, max: 100_000_000, default: 0 },
  },
  { _id: false },
)

const storeSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, trim: true, maxlength: 1000, default: '' },
    city: { type: String, required: true, trim: true, maxlength: 100 },
    state: { type: String, trim: true, maxlength: 100, default: '' },
    country: { type: String, uppercase: true, trim: true, minlength: 2, maxlength: 2, default: 'NG' },
    status: { type: String, enum: ['pending_review', 'approved', 'rejected', 'suspended'], default: 'pending_review', index: true },
    reviewNote: { type: String, trim: true, maxlength: 500, default: '' },
    paystackSubaccountCode: { type: String, default: '' },
    paystackTransferRecipientCode: { type: String, default: '', select: false },
    chargesEnabled: { type: Boolean, default: false },
    payoutsEnabled: { type: Boolean, default: false },
    pickupEnabled: { type: Boolean, default: true },
    sellerDeliveryEnabled: { type: Boolean, default: false },
    deliveryAreas: { type: [deliveryAreaSchema], default: [] },
    planTier: { type: String, enum: ['free', 'supper', 'ultra', 'pro'], default: 'free', required: true },
    planExpiresAt: { type: Date, default: null },
    planPriceKobo: { type: Number, min: 0, default: 0 },
    planBillingInterval: { type: String, enum: ['monthly', 'annually'], default: 'monthly' },
    planAutoRenew: { type: Boolean, default: false },
    paystackSubscriptionCode: { type: String, default: '', select: false },
    paystackEmailToken: { type: String, default: '', select: false },
    accentColor: { type: String, default: '#66804c', match: /^#[\da-f]{6}$/i },
    coverImageUrl: { type: String, default: '', maxlength: 2048 },
    coverImagePublicId: { type: String, default: '', select: false },
    layoutStyle: { type: String, enum: ['classic', 'editorial', 'grid'], default: 'classic' },
    featuredListingIds: { type: [mongoose.Schema.Types.ObjectId], ref: 'Listing', default: [] },
  },
  { timestamps: true },
)

export const Store = mongoose.model('Store', storeSchema)
