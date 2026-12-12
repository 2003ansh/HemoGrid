import { PROVIDER_CATEGORIES_FOR_RESOURCE } from '../../constants.js';
import { ApiError } from '../../utils/ApiError.js';
import { evaluateClinicalEligibility } from '../donors/eligibility.js';
import { toRequestDto } from '../emergency-requests/request.serializer.js';
import { createRealtime } from '../realtime/realtime.js';
import { Donor } from '../donors/donor.model.js';
import { Provider } from '../providers/provider.model.js';
import { BloodResource, IcuResource, OxygenResource } from '../resources/resource.models.js';

function publicDonor(donor) {
  return {
    id: donor._id.toString(),
    bloodGroup: donor.bloodGroup,
    distanceMeters: donor.distanceMeters,
    verificationStatus: donor.verificationStatus,
    available: donor.available,
    ...evaluateClinicalEligibility(),
  };
}

async function compatibleResources(providerIds, request) {
  if (providerIds.length === 0) return new Map();
  const now = new Date();
  let records;
  if (request.category === 'BLOOD') {
    records = await BloodResource.find({
      provider: { $in: providerIds },
      bloodGroup: request.bloodGroup,
      availableUnits: { $gt: 0 },
      $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }, { expiresAt: { $exists: false } }],
    });
  } else if (request.category === 'OXYGEN') {
    records = await OxygenResource.find({
      provider: { $in: providerIds },
      unit: request.unit,
      availableQuantity: { $gt: 0 },
    });
  } else {
    records = await IcuResource.find({ provider: { $in: providerIds }, availableBeds: { $gt: 0 } });
  }

  const grouped = new Map();
  for (const record of records) {
    const key = record.provider.toString();
    const list = grouped.get(key) ?? [];
    list.push(record);
    grouped.set(key, list);
  }
  return grouped;
}

function resourceSummary(request, resource) {
  if (request.category === 'BLOOD') {
    return {
      id: resource._id.toString(),
      type: 'BLOOD',
      bloodGroup: resource.bloodGroup,
      availableUnits: resource.availableUnits,
      expiresAt: resource.expiresAt?.toISOString?.() ?? null,
    };
  }
  if (request.category === 'OXYGEN') {
    return {
      id: resource._id.toString(),
      type: 'OXYGEN',
      supplyType: resource.supplyType,
      unit: resource.unit,
      availableQuantity: resource.availableQuantity,
      capacity: resource.capacity ?? null,
    };
  }
  return {
    id: resource._id.toString(),
    type: 'ICU',
    availableBeds: resource.availableBeds,
    totalBeds: resource.totalBeds,
    facilityCapabilities: resource.facilityCapabilities ?? [],
  };
}

export function createMatchingService({ requestService, realtime = createRealtime() }) {
  return {
    async match(user, requestId, radiusMeters) {
      const { request, owner } = await requestService.loadVisible(user, requestId);
      if (!owner && user.role !== 'ADMIN' && user.role !== 'SUPER_ADMIN') {
        throw new ApiError(404, 'Emergency request not found');
      }
      if (!['PENDING', 'MATCHING', 'PARTIALLY_FULFILLED'].includes(request.status)) {
        return { donors: [], providers: [], clinicalEligibility: 'UNCONFIGURED' };
      }
      if (request.status === 'PENDING') {
        request.status = 'MATCHING';
        await request.save();
      }

      const donors =
        request.category === 'BLOOD'
          ? await Donor.aggregate([
              {
                $geoNear: {
                  near: request.location,
                  key: 'location',
                  distanceField: 'distanceMeters',
                  maxDistance: radiusMeters,
                  spherical: true,
                  query: {
                    verificationStatus: { $nin: ['REJECTED', 'SUSPENDED'] },
                    available: true,
                    bloodGroup: request.bloodGroup,
                    user: { $ne: request.requester },
                  },
                },
              },
              {
                $lookup: {
                  from: 'users',
                  localField: 'user',
                  foreignField: '_id',
                  as: 'account',
                },
              },
              { $unwind: '$account' },
              {
                $match: {
                  'account.status': 'ACTIVE',
                  'account.privacy.appearInDonorSearch': { $ne: false },
                },
              },
              { $sort: { distanceMeters: 1 } },
              { $limit: 50 },
              {
                $project: {
                  bloodGroup: 1,
                  distanceMeters: 1,
                  verificationStatus: 1,
                  available: 1,
                },
              },
            ])
          : [];

      const providers = await Provider.aggregate([
        {
          $geoNear: {
            near: request.location,
            key: 'location',
            distanceField: 'distanceMeters',
            maxDistance: radiusMeters,
            spherical: true,
            query: {
              verificationStatus: 'VERIFIED',
              category: { $in: PROVIDER_CATEGORIES_FOR_RESOURCE[request.category] },
            },
          },
        },
        { $sort: { distanceMeters: 1 } },
        { $limit: 50 },
      ]);
      const resources = await compatibleResources(
        providers.map((provider) => provider._id),
        request,
      );

      const result = {
        ...evaluateClinicalEligibility(),
        donors: donors.map(publicDonor),
        providers: providers
          .filter((provider) => resources.has(provider._id.toString()))
          .map((provider) => ({
            id: provider._id.toString(),
            name: provider.name,
            category: provider.category,
            distanceMeters: provider.distanceMeters,
            address: provider.address,
            location: {
              longitude: provider.location.coordinates[0],
              latitude: provider.location.coordinates[1],
            },
            resources: resources
              .get(provider._id.toString())
              .map((resource) => resourceSummary(request, resource)),
          })),
      };
      realtime.requestMatched(toRequestDto(request));
      return result;
    },
  };
}
