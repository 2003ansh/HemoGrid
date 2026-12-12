import { Schema, model } from 'mongoose';

const auditSchema = new Schema(
  {
    actor: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    action: { type: String, required: true, maxlength: 80 },
    targetType: { type: String, required: true, maxlength: 80 },
    targetId: { type: Schema.Types.ObjectId, required: true },
    reason: { type: String, maxlength: 500, default: '' },
    previousState: { type: Schema.Types.Mixed },
    nextState: { type: Schema.Types.Mixed },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

auditSchema.index({ createdAt: -1 });

export const AuditLog = model('AuditLog', auditSchema, 'audit_logs');
