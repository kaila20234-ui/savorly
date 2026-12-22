import mongoose from 'mongoose'

const offerSchema = new mongoose.Schema({
  status: { type: String, enum: ['pending', 'accepted', 'declined'], required: true },
  priceCents: { type: Number, required: true, min: 50 },
  offeredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  createdAt: { type: Date, required: true },
  expiresAt: { type: Date, required: true },
  acceptedAt: { type: Date, default: null },
  usedAt: { type: Date, default: null },
}, { _id: true })

const conversationSchema = new mongoose.Schema(
  {
    buyer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    store: { type: mongoose.Schema.Types.ObjectId, ref: 'Store', required: true },
    listing: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', required: true },
    currentOffer: { type: offerSchema, default: null },
    lastMessageAt: { type: Date, default: Date.now },
    lastMessageText: { type: String, trim: true, maxlength: 1500, default: '' },
  },
  { timestamps: true },
)

conversationSchema.index({ buyer: 1, listing: 1 }, { unique: true })
conversationSchema.index({ buyer: 1, lastMessageAt: -1 })
conversationSchema.index({ seller: 1, lastMessageAt: -1 })

export const Conversation = mongoose.model('Conversation', conversationSchema)
