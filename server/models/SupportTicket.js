import mongoose from 'mongoose'

const supportTicketSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    category: { type: String, enum: ['order', 'account', 'seller', 'payment', 'complaint', 'other'], required: true },
    message: { type: String, required: true, trim: true, maxlength: 3000 },
    orderReference: { type: String, trim: true, maxlength: 100, default: '' },
    status: { type: String, enum: ['open', 'in_progress', 'resolved'], default: 'open', index: true },
    adminReply: { type: String, trim: true, maxlength: 3000, default: '' },
    emailStatus: { type: String, enum: ['not_configured', 'sent', 'failed'], default: 'not_configured' },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  },
  { timestamps: true },
)

supportTicketSchema.index({ status: 1, createdAt: -1 })

export const SupportTicket = mongoose.model('SupportTicket', supportTicketSchema)
