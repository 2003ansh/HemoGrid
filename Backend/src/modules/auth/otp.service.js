import { compare, hash } from 'bcryptjs';
import { ApiError } from '../../utils/ApiError.js';
import { randomOtp } from '../../utils/secrets.js';
import { OtpChallenge } from './otp.model.js';

export function createOtpService({ config, otpDelivery, now = () => new Date() }) {
  return {
    async requestOtp({ phone, purpose }) {
      const current = now();
      const existing = await OtpChallenge.findOne({ phone, purpose, consumedAt: null }).sort({
        createdAt: -1,
      });
      if (existing && existing.resendAvailableAt > current) {
        throw new ApiError(429, 'OTP resend is cooling down');
      }

      const otp = randomOtp(config.otpLength);
      const otpHash = await hash(`${config.otpPepper}:${otp}`, config.bcryptRounds);
      const challenge = await OtpChallenge.create({
        phone,
        purpose,
        otpHash,
        expiresAt: new Date(current.getTime() + config.otpTtlSeconds * 1000),
        resendAvailableAt: new Date(current.getTime() + config.otpResendCooldownSeconds * 1000),
        attempts: 0,
      });

      try {
        await otpDelivery.send({ phone, purpose, otp });
      } catch (error) {
        await OtpChallenge.deleteOne({ _id: challenge._id });
        throw error;
      }

      return {
        accepted: true,
        delivery:
          otpDelivery.mode === 'file'
            ? 'development-outbox'
            : otpDelivery.mode === 'sms'
              ? 'sms'
              : 'accepted',
      };
    },

    async consumeOtp({ phone, purpose, otp }) {
      const current = now();
      const challenge = await OtpChallenge.findOne({ phone, purpose, consumedAt: null }).sort({
        createdAt: -1,
      });
      if (!challenge || challenge.expiresAt <= current) {
        throw new ApiError(401, 'Invalid OTP');
      }
      if (challenge.attempts >= config.otpMaxAttempts) {
        throw new ApiError(401, 'Too many OTP attempts');
      }

      const matches = await compare(`${config.otpPepper}:${otp}`, challenge.otpHash);
      if (!matches) {
        challenge.attempts += 1;
        await challenge.save();
        if (challenge.attempts >= config.otpMaxAttempts) {
          throw new ApiError(401, 'Too many OTP attempts');
        }
        throw new ApiError(401, 'Invalid OTP');
      }

      challenge.consumedAt = current;
      await challenge.save();
      return { phone, purpose };
    },
  };
}
