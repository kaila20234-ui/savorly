import mongoose from 'mongoose'

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
    deliveryAddress: { type: String, trim: true, maxlength: 500, default: '' },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['buyer', 'seller', 'admin', 'manager'], default: 'buyer', required: true },
    status: { type: String, enum: ['active', 'suspended'], default: 'active', required: true },
    hasProfileImage: { type: Boolean, default: false },
    profileImage: { type: Buffer, select: false },
    profileImageUrl: { type: String, default: '', select: false },
    profileImagePublicId: { type: String, default: '', select: false },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } },
)

userSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.passwordHash
    delete ret.profileImage
    delete ret.profileImageUrl
    delete ret.profileImagePublicId
    delete ret.__v
    return ret
  },
})

export const User = mongoose.model('User', userSchema)
