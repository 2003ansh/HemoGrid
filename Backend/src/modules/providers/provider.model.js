import { Schema, model } from 'mongoose';
import { PROVIDER_CATEGORIES, VERIFICATION_STATUSES } from '../../constants.js';
import { pointSchema } from '../../models/point.js';

const documentSchema = new Schema(
  {
    documentType: { type: String, required: true, maxlength: 80 },
    originalName: { type: String, required: true, maxlength: 200 },
    submittedAt: { type: Date, default: Date.now },
  },
  { _id: true },
);

const providerSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    category: { type: String, enum: PROVIDER_CATEGORIES, required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 160 },
    location: { type: pointSchema, required: true },
    address: { type: String, required: true, maxlength: 300 },
    verificationStatus: {
      type: String,
      enum: VERIFICATION_STATUSES,
      default: 'PENDING',
      index: true,
    },
    verificationNote: { type: String, maxlength: 500, default: '' },
    documents: { type: [documentSchema], default: [] },
  },
  { timestamps: true },
);

providerSchema.index({ location: '2dsphere' });

export const Provider = model('Provider', providerSchema, 'providers');
