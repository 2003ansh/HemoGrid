import { Schema, model } from 'mongoose';
import { ACCOUNT_STATUSES, ROLES } from '../../constants.js';
import { pointSchema } from '../../models/point.js';

const userSchema = new Schema(
  {
    phone: { type: String, required: true, unique: true, index: true },
    name: { type: String, trim: true, maxlength: 120, default: '' },
    email: { type: String, trim: true, lowercase: true, maxlength: 200 },
    role: { type: String, enum: ROLES, default: 'USER', index: true },
    status: { type: String, enum: ACCOUNT_STATUSES, default: 'ACTIVE', index: true },
    location: { type: pointSchema },
    address: { type: String, maxlength: 300, default: '' },
    privacy: {
      sharePhoneWithProviders: { type: Boolean, default: false },
      appearInDonorSearch: { type: Boolean, default: true },
    },
  },
  { timestamps: true },
);

userSchema.index({ location: '2dsphere' }, { sparse: true });

export const User = model('User', userSchema, 'users');
