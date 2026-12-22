import mongoose from 'mongoose'

const auditLogSchema = new mongoose.Schema(
  {
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    action: { type: String, required: true, maxlength: 100 },
    targetType: { type: String, required: true, maxlength: 80 },
    targetId: { type: mongoose.Schema.Types.ObjectId, required: true },
    note: { type: String, maxlength: 500, default: '' },
  },
  { timestamps: true },
)

export const AuditLog = mongoose.model('AuditLog', auditLogSchema)
