import mongoose from 'mongoose'

const paystackEventSchema = new mongoose.Schema(
  {
    eventId: { type: String, required: true, unique: true },
    eventType: { type: String, required: true },
    processedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
)

export const PaystackEvent = mongoose.model('PaystackEvent', paystackEventSchema)
