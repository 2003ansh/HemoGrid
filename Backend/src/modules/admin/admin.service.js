import { ApiError } from '../../utils/ApiError.js';
import { pageResult } from '../../utils/pagination.js';
import { AuditLog } from './audit.model.js';
import { User } from '../users/user.model.js';
import { toUserDto } from '../users/user.serializer.js';
import { Donor } from '../donors/donor.model.js';
import { toDonorDto } from '../donors/donor.serializer.js';
import { Provider } from '../providers/provider.model.js';
import { toProviderDto } from '../providers/provider.service.js';
import { BloodResource, IcuResource, OxygenResource } from '../resources/resource.models.js';
import { EmergencyRequest } from '../emergency-requests/request.model.js';
import { createRealtime } from '../realtime/realtime.js';

async function audit(entry) {
  await AuditLog.create(entry);
}

export function createAdminService({
  requestService,
  sessionService,
  realtime = createRealtime(),
}) {
  return {
    async listUsers(query) {
      const filter = {};
      if (query.role) filter.role = query.role;
      if (query.status) filter.status = query.status;
      const [items, total] = await Promise.all([
        User.find(filter)
          .sort({ createdAt: -1 })
          .skip((query.page - 1) * query.limit)
          .limit(query.limit),
        User.countDocuments(filter),
      ]);
      return pageResult({
        items: items.map(toUserDto),
        page: query.page,
        limit: query.limit,
        total,
      });
    },

    async changeRole(actor, userId, { role, reason }) {
      if (actor.role !== 'SUPER_ADMIN') throw new ApiError(403, 'Super admin access is required');
      if (actor._id.toString() === userId)
        throw new ApiError(409, 'You cannot change your own role');
      const user = await User.findById(userId);
      if (!user) throw new ApiError(404, 'User not found');
      const previous = user.role;
      user.role = role;
      await user.save();
      await audit({
        actor: actor._id,
        action: 'USER_ROLE_CHANGED',
        targetType: 'User',
        targetId: user._id,
        reason,
        previousState: { role: previous },
        nextState: { role },
      });
      return toUserDto(user);
    },

    async deactivateUser(actor, userId, { reason }) {
      if (actor._id.toString() === userId)
        throw new ApiError(409, 'You cannot deactivate your own account here');
      const user = await User.findById(userId);
      if (!user) throw new ApiError(404, 'User not found');
      const previous = user.status;
      user.status = 'DEACTIVATED';
      await user.save();
      await sessionService.revokeAll(user._id);
      await audit({
        actor: actor._id,
        action: 'USER_DEACTIVATED',
        targetType: 'User',
        targetId: user._id,
        reason,
        previousState: { status: previous },
        nextState: { status: 'DEACTIVATED' },
      });
      return toUserDto(user);
    },

    async reviewDonor(actor, donorId, { decision, reason }) {
      const donor = await Donor.findById(donorId);
      if (!donor) throw new ApiError(404, 'Donor profile not found');
      const previous = donor.verificationStatus;
      donor.verificationStatus = decision;
      donor.verificationNote = reason;
      if (decision !== 'VERIFIED') donor.available = false;
      await donor.save();
      await audit({
        actor: actor._id,
        action: 'DONOR_VERIFICATION',
        targetType: 'Donor',
        targetId: donor._id,
        reason,
        previousState: { verificationStatus: previous },
        nextState: { verificationStatus: decision },
      });
      const dto = toDonorDto(donor);
      realtime.donorVerificationUpdated(dto);
      return dto;
    },

    async reviewProvider(actor, providerId, { decision, reason }) {
      const provider = await Provider.findById(providerId);
      if (!provider) throw new ApiError(404, 'Provider profile not found');
      const previous = provider.verificationStatus;
      provider.verificationStatus = decision;
      provider.verificationNote = reason;
      await provider.save();
      await audit({
        actor: actor._id,
        action: 'PROVIDER_VERIFICATION',
        targetType: 'Provider',
        targetId: provider._id,
        reason,
        previousState: { verificationStatus: previous },
        nextState: { verificationStatus: decision },
      });
      const dto = toProviderDto(provider);
      realtime.providerAvailabilityUpdated(dto);
      return dto;
    },

    async suspendProvider(actor, providerId, { reason }) {
      return this.reviewProvider(actor, providerId, { decision: 'SUSPENDED', reason });
    },

    async cancelRequest(actor, requestId, { reason }) {
      const updated = await requestService.cancel(actor, requestId, { reason });
      await audit({
        actor: actor._id,
        action: 'REQUEST_CANCELLED',
        targetType: 'EmergencyRequest',
        targetId: requestId,
        reason,
        previousState: null,
        nextState: { status: 'CANCELLED' },
      });
      return updated;
    },

    async resourceSummary() {
      const [blood, oxygen, icu, requests] = await Promise.all([
        BloodResource.aggregate([
          {
            $group: {
              _id: '$bloodGroup',
              availableUnits: { $sum: '$availableUnits' },
              reservedUnits: { $sum: '$reservedUnits' },
            },
          },
        ]),
        OxygenResource.aggregate([
          {
            $group: {
              _id: { supplyType: '$supplyType', unit: '$unit' },
              availableQuantity: { $sum: '$availableQuantity' },
              reservedQuantity: { $sum: '$reservedQuantity' },
            },
          },
        ]),
        IcuResource.aggregate([
          {
            $group: {
              _id: null,
              availableBeds: { $sum: '$availableBeds' },
              reservedBeds: { $sum: '$reservedBeds' },
              totalBeds: { $sum: '$totalBeds' },
            },
          },
        ]),
        EmergencyRequest.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      ]);
      return {
        blood,
        oxygen,
        icu: icu[0] ?? { availableBeds: 0, reservedBeds: 0, totalBeds: 0 },
        requests,
      };
    },

    async listAudit(query) {
      const [items, total] = await Promise.all([
        AuditLog.find()
          .sort({ createdAt: -1 })
          .skip((query.page - 1) * query.limit)
          .limit(query.limit),
        AuditLog.countDocuments(),
      ]);
      return pageResult({
        items: items.map((entry) => ({
          id: entry._id.toString(),
          actorId: entry.actor.toString(),
          action: entry.action,
          targetType: entry.targetType,
          targetId: entry.targetId.toString(),
          reason: entry.reason ?? '',
          previousState: entry.previousState ?? null,
          nextState: entry.nextState ?? null,
          createdAt: entry.createdAt.toISOString(),
        })),
        page: query.page,
        limit: query.limit,
        total,
      });
    },
  };
}
