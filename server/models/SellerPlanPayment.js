import mongoose from 'mongoose'

const sellerPlanPaymentSchema = new mongoose.Schema(
  {
    store: { type: mongoose.Schema.Types.ObjectId, ref: 'Store', required: true, index: true },
    reference: { type: String, required: true, unique: true },
    planKey: { type: String, enum: ['supper', 'ultra', 'pro'], required: true },
    amountKobo: { type: Number, required: true, min: 5000 },
    billingInterval: { type: String, enum: ['monthly', 'annually'], required: true },
    autoRenew: { type: Boolean, required: true },
    paystackPlanCode: { type: String, default: '' },
    paystackSubscriptionCode: { type: String, default: '', select: false },
    paystackEmailToken: { type: String, default: '', select: false },
    status: { type: String, enum: ['pending', 'paid', 'failed', 'needs_support'], default: 'pending', index: true },
    paystackTransactionId: { type: String, default: '' },
  },
  { timestamps: true },
)

export const SellerPlanPayment = mongoose.model('SellerPlanPayment', sellerPlanPaymentSchema)
