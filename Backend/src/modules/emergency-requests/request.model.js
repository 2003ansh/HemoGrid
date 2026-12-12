import { Schema, model } from 'mongoose';
import {
  BLOOD_GROUPS,
  REQUEST_STATUSES,
  RESOURCE_CATEGORIES,
  URGENCY_LEVELS,
} from '../../constants.js';
import { pointSchema } from '../../models/point.js';

const requestSchema = new Schema(
  {
    requester: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    category: { type: String, enum: RESOURCE_CATEGORIES, required: true, index: true },
    quantity: { type: Number, required: true, min: 1 },
    unit: { type: String, required: true },
    bloodGroup: { type: String, enum: BLOOD_GROUPS },
    urgency: { type: String, enum: URGENCY_LEVELS, required: true },
    requiredBy: { type: Date, required: true },
    location: { type: pointSchema, required: true },
    address: { type: String, required: true, maxlength: 300 },
    description: { type: String, maxlength: 2000, default: '' },
    status: { type: String, enum: REQUEST_STATUSES, default: 'PENDING', index: true },
    expiresAt: { type: Date, required: true },
    allocatedQuantity: { type: Number, required: true, min: 0, default: 0 },
  },
  { timestamps: true },
);

requestSchema.index({ location: '2dsphere' });
requestSchema.index({ requester: 1, createdAt: -1 });

export const EmergencyRequest = model('EmergencyRequest', requestSchema, 'emergency_requests');
