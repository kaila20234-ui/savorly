import mongoose from 'mongoose'

const listingSchema = new mongoose.Schema(
  {
    store: { type: mongoose.Schema.Types.ObjectId, ref: 'Store', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, required: true, trim: true, maxlength: 1500 },
    category: { type: String, required: true, trim: true, maxlength: 60, index: true },
    photoUrl: { type: String, trim: true, maxlength: 2048, default: '' },
    priceCents: { type: Number, required: true, min: 50, max: 100000000 },
    quantity: { type: Number, required: true, min: 0, max: 10000 },
    ingredients: [{ type: String, trim: true, maxlength: 100 }],
    allergens: [{ type: String, trim: true, maxlength: 100 }],
    pickupAvailable: { type: Boolean, default: true },
    sellerDeliveryAvailable: { type: Boolean, default: false },
    status: { type: String, enum: ['pending_review', 'active', 'paused', 'rejected'], default: 'pending_review', index: true },
    reviewNote: { type: String, trim: true, maxlength: 500, default: '' },
  },
  { timestamps: true },
)

listingSchema.index({ status: 1, category: 1, createdAt: -1 })
listingSchema.index({ name: 'text', description: 'text', category: 'text' })

export const Listing = mongoose.model('Listing', listingSchema)
