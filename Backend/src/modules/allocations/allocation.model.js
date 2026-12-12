import { Schema, model } from 'mongoose';
import { RESOURCE_CATEGORIES } from '../../constants.js';

const allocationSchema = new Schema(
  {
    request: { type: Schema.Types.ObjectId, ref: 'EmergencyRequest', required: true, index: true },
    provider: { type: Schema.Types.ObjectId, ref: 'Provider', required: true },
    resourceType: { type: String, enum: RESOURCE_CATEGORIES, required: true },
    resourceId: { type: Schema.Types.ObjectId, required: true },
    decision: { type: String, enum: ['ACCEPTED', 'DECLINED'], required: true },
    quantity: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ['RESERVED', 'RELEASED', 'DECLINED'], required: true },
  },
  { timestamps: true },
);

allocationSchema.index({ request: 1, provider: 1 }, { unique: true });

const donorResponseSchema = new Schema(
  {
    request: { type: Schema.Types.ObjectId, ref: 'EmergencyRequest', required: true },
    donor: { type: Schema.Types.ObjectId, ref: 'Donor', required: true },
    decision: { type: String, enum: ['ACCEPT', 'DECLINE'], required: true },
  },
  { timestamps: true },
);

donorResponseSchema.index({ request: 1, donor: 1 }, { unique: true });

export const Allocation = model('Allocation', allocationSchema, 'allocations');
export const DonorResponse = model('DonorResponse', donorResponseSchema, 'donor_responses');
