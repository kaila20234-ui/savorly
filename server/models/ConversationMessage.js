import mongoose from 'mongoose'

const conversationMessageSchema = new mongoose.Schema(
  {
    conversation: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', required: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    senderRole: { type: String, enum: ['buyer', 'seller'], required: true },
    kind: { type: String, enum: ['text', 'offer', 'offer_accepted', 'offer_declined'], required: true },
    body: { type: String, trim: true, maxlength: 1500, default: '' },
    priceCents: { type: Number, min: 50, default: null },
  },
  { timestamps: true },
)

conversationMessageSchema.index({ conversation: 1, createdAt: -1 })

export const ConversationMessage = mongoose.model('ConversationMessage', conversationMessageSchema)
