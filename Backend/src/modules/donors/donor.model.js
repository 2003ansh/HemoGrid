import { Schema, model } from 'mongoose';
import { BLOOD_GROUPS, VERIFICATION_STATUSES } from '../../constants.js';
import { pointSchema } from '../../models/point.js';

const documentSchema = new Schema(
  {
    documentType: { type: String, required: true, maxlength: 80 },
    originalName: { type: String, required: true, maxlength: 200 },
    submittedAt: { type: Date, default: Date.now },
  },
  { _id: true },
);

const donorSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    bloodGroup: { type: String, enum: BLOOD_GROUPS, required: true },
    available: { type: Boolean, default: false },
    lastDonationDate: { type: Date },
    verificationStatus: {
      type: String,
      enum: VERIFICATION_STATUSES,
      default: 'VERIFIED',
      index: true,
    },
    verificationNote: { type: String, maxlength: 500, default: '' },
    documents: { type: [documentSchema], default: [] },
    location: { type: pointSchema, required: true },
  },
  { timestamps: true },
);

donorSchema.index({ location: '2dsphere' });
donorSchema.index({ bloodGroup: 1, verificationStatus: 1, available: 1 });

export const Donor = model('Donor', donorSchema, 'donors');
