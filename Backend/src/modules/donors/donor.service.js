import { ApiError } from '../../utils/ApiError.js';
import { toGeoPoint } from '../../utils/geo.js';
import { User } from '../users/user.model.js';
import { Donor } from './donor.model.js';
import { toDonorDto } from './donor.serializer.js';
import { createRealtime } from '../realtime/realtime.js';
import { evaluateClinicalEligibility, evaluateStructuralEligibility } from './eligibility.js';

function resolveLocation(user, input) {
  if (input.longitude !== undefined && input.latitude !== undefined) return toGeoPoint(input);
  if (user.location?.coordinates?.length === 2) return user.location;
  throw new ApiError(400, 'Validation failed', [
    { field: 'location', message: 'Save a location on your profile before creating a donor profile' },
  ]);
}

async function requireOwnDonor(user) {
  const donor = await Donor.findOne({ user: user._id });
  if (!donor) {
    throw new ApiError(404, 'Donor profile not found');
  }
  return donor;
}

export function createDonorService({ realtime = createRealtime() } = {}) {
  return {
    async register(user, input) {
      if (user.role === 'ADMIN' || user.role === 'SUPER_ADMIN' || user.role === 'PROVIDER') {
        throw new ApiError(409, 'This account cannot register as a donor');
      }
      const existing = await Donor.findOne({ user: user._id });
      if (existing) {
        throw new ApiError(409, 'Donor profile already exists');
      }

      const donor = await Donor.create({
        user: user._id,
        bloodGroup: input.bloodGroup,
        available: input.available ?? false,
        lastDonationDate: input.lastDonationDate,
        location: resolveLocation(user, input),
        verificationStatus: 'VERIFIED',
      });
      if (user.role === 'USER') {
        await User.updateOne({ _id: user._id }, { role: 'DONOR' });
        user.role = 'DONOR';
      }
      return toDonorDto(donor);
    },

    async getMine(user) {
      return toDonorDto(await requireOwnDonor(user));
    },

    async updateMine(user, input) {
      const donor = await requireOwnDonor(user);
      if (input.bloodGroup) donor.bloodGroup = input.bloodGroup;
      if (input.lastDonationDate !== undefined) donor.lastDonationDate = input.lastDonationDate;
      if (input.longitude !== undefined) donor.location = resolveLocation(user, input);
      await donor.save();
      return toDonorDto(donor);
    },

    async updateAvailability(user, { available }) {
      const donor = await requireOwnDonor(user);
      if (donor.verificationStatus === 'SUSPENDED' || donor.verificationStatus === 'REJECTED') {
        throw new ApiError(
          409,
          'Donor availability cannot change in the current verification status',
        );
      }
      donor.available = available;
      await donor.save();
      const dto = toDonorDto(donor);
      realtime.donorAvailabilityUpdated(dto);
      return dto;
    },

    async addDocument(user, input) {
      const donor = await requireOwnDonor(user);
      donor.documents.push({ documentType: input.documentType, originalName: input.originalName });
      if (donor.verificationStatus === 'REJECTED') {
        donor.verificationStatus = 'PENDING';
      }
      await donor.save();
      return toDonorDto(donor);
    },

    async eligibility(user) {
      const donor = await requireOwnDonor(user);
      const account = await User.findById(user._id);
      return {
        ...evaluateStructuralEligibility(donor, account),
        ...evaluateClinicalEligibility(),
      };
    },
  };
}
