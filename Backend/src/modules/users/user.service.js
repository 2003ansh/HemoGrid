import { ApiError } from '../../utils/ApiError.js';
import { toGeoPoint } from '../../utils/geo.js';
import { User } from './user.model.js';
import { toUserDto } from './user.serializer.js';

export function createUserService({ authService }) {
  return {
    getMe(user) {
      return toUserDto(user);
    },

    async updateProfile(user, { name }) {
      user.name = name;
      await user.save();
      return toUserDto(user);
    },

    async updateContact(user, { email, phone, otp }) {
      if (email !== undefined) {
        user.email = email || undefined;
      }

      if (phone && phone !== user.phone) {
        const taken = await User.findOne({ phone, _id: { $ne: user._id } });
        if (taken) {
          throw new ApiError(409, 'An account already exists for this mobile number');
        }
        await authService.otpService.consumeOtp({ phone, purpose: 'PHONE_CHANGE', otp });
        user.phone = phone;
      }

      await user.save();
      return toUserDto(user);
    },

    async requestPhoneChange(user, { phone, ip }) {
      if (phone === user.phone) {
        throw new ApiError(400, 'Validation failed', [
          { field: 'phone', message: 'Phone number is unchanged' },
        ]);
      }
      const taken = await User.findOne({ phone });
      if (taken) {
        throw new ApiError(409, 'An account already exists for this mobile number');
      }
      return authService.requestOtp({ phone, purpose: 'PHONE_CHANGE', ip });
    },

    async updateLocation(user, input) {
      user.location = toGeoPoint(input);
      if (input.address !== undefined) {
        user.address = input.address;
      }
      await user.save();
      return toUserDto(user);
    },

    async updatePrivacy(user, privacy) {
      if (privacy.sharePhoneWithProviders !== undefined) {
        user.privacy.sharePhoneWithProviders = privacy.sharePhoneWithProviders;
      }
      if (privacy.appearInDonorSearch !== undefined) {
        user.privacy.appearInDonorSearch = privacy.appearInDonorSearch;
      }
      await user.save();
      return toUserDto(user);
    },

    async deactivate(user) {
      user.status = 'DEACTIVATED';
      await user.save();
      await authService.sessionService.revokeAll(user._id);
      return { status: user.status };
    },

    listSessions(user) {
      return authService.sessionService.listActive(user._id);
    },

    revokeSession(user, sessionId) {
      return authService.sessionService.revokeOwned(user._id, sessionId);
    },
  };
}
