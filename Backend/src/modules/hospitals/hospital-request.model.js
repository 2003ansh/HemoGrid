import { Schema, model } from 'mongoose';
import { HOSPITAL_REQUEST_STATUSES, HOSPITAL_RESOURCE_TYPES } from '../../constants.js';

const hospitalRequestSchema = new Schema(
  {
    requester: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    provider: { type: Schema.Types.ObjectId, ref: 'Provider', required: true, index: true },
    resourceType: { type: String, enum: HOSPITAL_RESOURCE_TYPES, required: true },
    quantity: { type: Number, required: true, min: 1 },
    unit: { type: String, required: true },
    note: { type: String, maxlength: 500, default: '' },
    status: { type: String, enum: HOSPITAL_REQUEST_STATUSES, default: 'PENDING', index: true },
    decisionReason: { type: String, maxlength: 500, default: '' },
  },
  { timestamps: true },
);

hospitalRequestSchema.index({ provider: 1, status: 1, createdAt: -1 });
hospitalRequestSchema.index({ requester: 1, createdAt: -1 });

export const HospitalRequest = model('HospitalRequest', hospitalRequestSchema, 'hospital_requests');
