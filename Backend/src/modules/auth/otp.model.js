import { Schema, model } from 'mongoose';
import { OTP_PURPOSES } from '../../constants.js';

const otpChallengeSchema = new Schema(
  {
    phone: { type: String, required: true, index: true },
    purpose: { type: String, enum: OTP_PURPOSES, required: true },
    otpHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    resendAvailableAt: { type: Date, required: true },
    attempts: { type: Number, required: true, default: 0 },
    consumedAt: { type: Date },
  },
  { timestamps: true },
);

otpChallengeSchema.index({ phone: 1, purpose: 1, createdAt: -1 });

export const OtpChallenge = model('OtpChallenge', otpChallengeSchema, 'otp_challenges');
