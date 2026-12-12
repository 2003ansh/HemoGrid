import { PROVIDER_CATEGORIES_FOR_RESOURCE } from '../../constants.js';
import { ApiError } from '../../utils/ApiError.js';
import { Allocation, DonorResponse } from './allocation.model.js';
import { Donor } from '../donors/donor.model.js';
import { Provider } from '../providers/provider.model.js';
import { BloodResource, IcuResource, OxygenResource } from '../resources/resource.models.js';
import { evaluateClinicalEligibility } from '../donors/eligibility.js';
import { reserveForRequest, withTransaction } from './reservation.js';
import { toRequestDto } from '../emergency-requests/request.serializer.js';
import { createRealtime } from '../realtime/realtime.js';

const MODELS = { BLOOD: BloodResource, OXYGEN: OxygenResource, ICU: IcuResource };

async function assertResource(provider, request, resourceId) {
  const model = MODELS[request.category];
  const resource = await model.findOne({ _id: resourceId, provider: provider._id });
  if (!resource) throw new ApiError(404, 'Resource not found');
  if (request.category === 'BLOOD' && resource.bloodGroup !== request.bloodGroup) {
    throw new ApiError(409, 'Blood group does not match the request');
  }
  if (request.category === 'OXYGEN' && resource.unit !== request.unit) {
    throw new ApiError(409, 'Oxygen unit does not match the request');
  }
  if (request.category === 'BLOOD' && resource.expiresAt && resource.expiresAt <= new Date()) {
    throw new ApiError(409, 'Blood inventory is expired');
  }
  return resource;
}

export function createAllocationService({ requestService, realtime = createRealtime() }) {
  return {
    async respondAsProvider(user, requestId, input) {
      const provider = await Provider.findOne({ user: user._id });
      if (!provider || provider.verificationStatus !== 'VERIFIED') {
        throw new ApiError(403, 'A verified provider profile is required');
      }
      const { request } = await requestService.loadVisible(user, requestId);
      if (!PROVIDER_CATEGORIES_FOR_RESOURCE[request.category].includes(provider.category)) {
        throw new ApiError(409, 'This provider category cannot fulfill the request');
      }
      await assertResource(provider, request, input.resourceId);
      if (input.decision === 'DECLINE') {
        try {
          await Allocation.create({
            request: request._id,
            provider: provider._id,
            resourceType: request.category,
            resourceId: input.resourceId,
            decision: 'DECLINED',
            quantity: 0,
            status: 'DECLINED',
          });
        } catch (error) {
          if (error?.code === 11000)
            throw new ApiError(409, 'A response already exists for this request');
          throw error;
        }
        const declined = { decision: 'DECLINED', request: toRequestDto(request) };
        realtime.providerResponded({
          requestId: request._id.toString(),
          providerId: provider._id.toString(),
          decision: 'DECLINED',
          status: declined.request.status,
        });
        return declined;
      }

      try {
        const result = await withTransaction((session) =>
          reserveForRequest({
            requestId: request._id,
            providerId: provider._id,
            resourceType: request.category,
            resourceId: input.resourceId,
            quantity: input.quantity,
            session,
          }),
        );
        const accepted = {
          decision: 'ACCEPTED',
          allocationId: result.allocation._id.toString(),
          quantity: result.allocation.quantity,
          request: toRequestDto(result.request),
        };
        realtime.providerResponded({
          requestId: accepted.request.id,
          providerId: provider._id.toString(),
          decision: 'ACCEPTED',
          status: accepted.request.status,
        });
        if (accepted.request.status === 'FULFILLED') {
          realtime.requestFulfilled(accepted.request);
        } else {
          realtime.requestUpdated(accepted.request);
        }
        return accepted;
      } catch (error) {
        if (error?.code === 11000)
          throw new ApiError(409, 'A response already exists for this request');
        throw error;
      }
    },

    async respondAsDonor(user, requestId, input) {
      const donor = await Donor.findOne({ user: user._id });
      if (!donor) throw new ApiError(403, 'A donor profile is required');
      if (donor.verificationStatus === 'REJECTED' || donor.verificationStatus === 'SUSPENDED') {
        throw new ApiError(403, 'This donor profile cannot respond');
      }
      const { request } = await requestService.loadVisible(user, requestId);
      if (request.category !== 'BLOOD' || donor.bloodGroup !== request.bloodGroup) {
        throw new ApiError(409, 'Donor blood group does not match the request');
      }
      try {
        await DonorResponse.create({
          request: request._id,
          donor: donor._id,
          decision: input.decision,
        });
      } catch (error) {
        if (error?.code === 11000)
          throw new ApiError(409, 'A response already exists for this request');
        throw error;
      }
      realtime.donorResponded({
        requestId: request._id.toString(),
        donorId: donor._id.toString(),
        userId: user._id.toString(),
        decision: input.decision,
      });
      return {
        decision: input.decision,
        fulfillmentChanged: false,
        ...evaluateClinicalEligibility(),
      };
    },

    async fulfillment(user, requestId) {
      const { request, owner } = await requestService.loadVisible(user, requestId);
      if (!owner && user.role !== 'ADMIN' && user.role !== 'SUPER_ADMIN') {
        throw new ApiError(404, 'Emergency request not found');
      }
      const allocations = await Allocation.find({ request: request._id }).sort({ createdAt: 1 });
      return {
        request: toRequestDto(request),
        allocations: allocations.map((allocation) => ({
          id: allocation._id.toString(),
          providerId: allocation.provider.toString(),
          resourceType: allocation.resourceType,
          resourceId: allocation.resourceId.toString(),
          decision: allocation.decision,
          quantity: allocation.quantity,
          status: allocation.status,
        })),
      };
    },
  };
}
