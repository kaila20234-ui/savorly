import mongoose from 'mongoose'

const orderItemSchema = new mongoose.Schema(
  {
    listing: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', required: true },
    name: { type: String, required: true },
    unitPriceCents: { type: Number, required: true },
    quantity: { type: Number, required: true, min: 1 },
  },
  { _id: false },
)

const orderSchema = new mongoose.Schema(
  {
    buyer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    store: { type: mongoose.Schema.Types.ObjectId, ref: 'Store', required: true, index: true },
    items: { type: [orderItemSchema], required: true, validate: [(items) => items.length > 0, 'Order must contain items'] },
    fulfillment: { type: String, enum: ['pickup', 'seller_delivery'], required: true },
    pickupLocation: { type: String, trim: true, maxlength: 500, default: '' },
    pickupWindow: { type: String, trim: true, maxlength: 120, default: '' },
    pickupInstructions: { type: String, trim: true, maxlength: 1000, default: '' },
    deliveryAddress: { type: String, trim: true, maxlength: 500, default: '' },
    deliveryArea: { type: String, trim: true, maxlength: 250, default: '' },
    deliveryFeeCents: { type: Number, required: true, min: 0, default: 0 },
    negotiationConversation: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', default: null },
    negotiationOfferId: { type: mongoose.Schema.Types.ObjectId, default: null },
    subtotalCents: { type: Number, required: true, min: 1 },
    marketplaceFeeCents: { type: Number, required: true, min: 0 },
    totalCents: { type: Number, required: true, min: 1 },
    currency: { type: String, default: 'ngn', lowercase: true },
    status: {
      type: String,
      enum: ['pending_payment', 'awaiting_seller', 'accepted', 'preparing', 'ready', 'completed', 'declined', 'cancelled', 'payment_failed', 'expired', 'needs_support'],
      default: 'pending_payment',
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'refund_pending', 'refunded', 'failed', 'expired'],
      default: 'pending',
      index: true,
    },
    paidAt: { type: Date, default: null },
    idempotencyKey: { type: String, required: true },
    paystackReference: { type: String, default: '' },
    paystackTransactionId: { type: String, default: '' },
    checkoutUrl: { type: String, default: '' },
    payoutStatus: {
      type: String,
      enum: ['not_applicable', 'held', 'transfer_pending', 'paid_out', 'failed'],
      default: 'not_applicable',
      index: true,
    },
    paystackTransferReference: { type: String, default: '' },
    paystackTransferCode: { type: String, default: '' },
    payoutAttempt: { type: Number, min: 0, default: 0 },
    buyerConfirmedAt: { type: Date, default: null },
    paidOutAt: { type: Date, default: null },
    reservedAt: { type: Date, default: Date.now },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true },
)

orderSchema.index({ buyer: 1, idempotencyKey: 1 }, { unique: true })
orderSchema.index({ store: 1, createdAt: -1 })
orderSchema.index({ buyer: 1, createdAt: -1 })
orderSchema.index({ paystackReference: 1 }, { sparse: true })
orderSchema.index({ paystackTransferReference: 1 })
orderSchema.index({ status: 1, reservedAt: 1 })

export const Order = mongoose.model('Order', orderSchema)
