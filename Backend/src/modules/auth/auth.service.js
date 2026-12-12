import { ApiError } from '../../utils/ApiError.js';
import { consumeLimit } from '../../middleware/rateLimit.js';
import { User } from '../users/user.model.js';
import { createOtpService } from './otp.service.js';
import { createSessionService } from './session.service.js';

const DEV_DIRECT_LOGIN_PHONE = '+919178662419';

export function createAuthService({ config, otpDelivery, phoneLimiter, ipLimiter, now }) {
  const otpService = createOtpService({ config, otpDelivery, now });
  const sessionService = createSessionService({ config, now });

  return {
    otpService,
    sessionService,

    async requestOtp({ phone, purpose, ip, meta }) {
      await consumeLimit(ipLimiter, `otp-ip:${ip || 'unknown'}`);
      await consumeLimit(phoneLimiter, `otp-phone:${phone}`);

      if (
        config.nodeEnv === 'development' &&
        phone === DEV_DIRECT_LOGIN_PHONE &&
        (purpose === 'LOGIN' || purpose === 'REGISTER')
      ) {
        let user = await User.findOne({ phone });
        if (user?.status === 'DEACTIVATED') {
          throw new ApiError(403, 'Account is not active');
        }
        if (!user) {
          user = await User.create({ phone, name: 'Dev', role: 'USER' });
        }
        return sessionService.issue(user, meta ?? { ip: ip ?? '', userAgent: '' });
      }

      if (purpose === 'REGISTER') {
        const existing = await User.findOne({ phone });
        if (existing) {
          throw new ApiError(409, 'An account already exists for this mobile number');
        }
      }

      if (purpose === 'LOGIN' || purpose === 'PHONE_CHANGE') {
        if (purpose === 'LOGIN') {
          const existing = await User.findOne({ phone, status: 'ACTIVE' });
          if (!existing) {
            return { accepted: true, delivery: 'accepted' };
          }
        }
      }

      return otpService.requestOtp({ phone, purpose });
    },

    async verify({ phone, purpose, otp, name, meta }) {
      await consumeLimit(phoneLimiter, `otp-verify:${phone}`);
      await otpService.consumeOtp({ phone, purpose, otp });

      if (purpose === 'REGISTER') {
        try {
          const user = await User.create({ phone, name: name ?? '', role: 'USER' });
          return sessionService.issue(user, meta);
        } catch (error) {
          if (error?.code === 11000) {
            throw new ApiError(409, 'An account already exists for this mobile number');
          }
          throw error;
        }
      }

      if (purpose !== 'LOGIN') {
        throw new ApiError(400, 'Validation failed', [
          {
            field: 'purpose',
            message: 'Use the contact update endpoint to confirm a phone change',
          },
        ]);
      }

      const user = await User.findOne({ phone, status: 'ACTIVE' });
      if (!user) {
        throw new ApiError(401, 'Invalid OTP');
      }
      return sessionService.issue(user, meta);
    },

    refresh(refreshToken, meta) {
      return sessionService.rotate(refreshToken, meta);
    },

    logout(refreshToken) {
      return sessionService.revoke(refreshToken);
    },
  };
}
