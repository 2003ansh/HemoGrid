import {
  ADMIN_ROLES,
  OPEN_REQUEST_STATUSES,
  PROVIDER_CATEGORIES_FOR_RESOURCE,
} from '../../constants.js';
import { ApiError } from '../../utils/ApiError.js';
import { toGeoPoint } from '../../utils/geo.js';
import { pageResult } from '../../utils/pagination.js';
import { closeRequest, withTransaction } from '../allocations/reservation.js';
import { Provider } from '../providers/provider.model.js';
import { EmergencyRequest } from './request.model.js';
import { createRealtime } from '../realtime/realtime.js';
import { toProviderRequestDto, toRequestDto } from './request.serializer.js';

function isAdmin(user) {
  return ADMIN_ROLES.includes(user.role);
}

async function expireDue() {
  const due = await EmergencyRequest.find({
    status: { $in: OPEN_REQUEST_STATUSES },
    expiresAt: { $lte: new Date() },
  }).select('_id');
  for (const request of due) {
    await withTransaction((session) =>
      closeRequest({ requestId: request._id, status: 'EXPIRED', session }),
    );
  }
}

async function loadVisible(user, requestId) {
  await expireDue();
  const request = await EmergencyRequest.findById(requestId);
  if (!request) throw new ApiError(404, 'Emergency request not found');
  const owner = request.requester.toString() === user._id.toString();
  if (owner || isAdmin(user) || user.role === 'PROVIDER' || user.role === 'DONOR')
    return { request, owner };
  throw new ApiError(404, 'Emergency request not found');
}

export function createRequestService({ realtime = createRealtime() } = {}) {
  return {
    async create(user, input) {
      const request = await EmergencyRequest.create({
        requester: user._id,
        category: input.category,
        quantity: input.quantity,
        unit: input.unit,
        bloodGroup: input.category === 'BLOOD' ? input.bloodGroup : undefined,
        urgency: input.urgency,
        requiredBy: input.requiredBy,
        expiresAt: input.expiresAt,
        location: toGeoPoint(input),
        address: input.address,
        description: input.description ?? '',
      });
      const dto = toRequestDto(request);
      realtime.requestCreated(dto);
      return dto;
    },

    async listMine(user, query) {
      await expireDue();
      const filter = { requester: user._id };
      if (query.status) filter.status = query.status;
      if (query.category) filter.category = query.category;
      const sortField = query.sort ?? 'createdAt';
      const direction = query.direction === 'asc' ? 1 : -1;
      const [items, total] = await Promise.all([
        EmergencyRequest.find(filter)
          .sort({ [sortField]: direction })
          .skip((query.page - 1) * query.limit)
          .limit(query.limit),
        EmergencyRequest.countDocuments(filter),
      ]);
      return pageResult({
        items: items.map(toRequestDto),
        page: query.page,
        limit: query.limit,
        total,
      });
    },

    async listOpenForProvider(user, query) {
      await expireDue();
      const provider = await Provider.findOne({ user: user._id, verificationStatus: 'VERIFIED' });
      if (!provider) throw new ApiError(403, 'A verified provider profile is required');
      const categories = Object.entries(PROVIDER_CATEGORIES_FOR_RESOURCE)
        .filter(([, allowed]) => allowed.includes(provider.category))
        .map(([category]) => category);
      const radius = query.radiusMeters;
      const geoNear = () => ({
        $geoNear: {
          near: provider.location,
          key: 'location',
          distanceField: 'distanceMeters',
          maxDistance: radius,
          spherical: true,
          query: { status: { $in: OPEN_REQUEST_STATUSES }, category: { $in: categories } },
        },
      });
      const [requests, counted] = await Promise.all([
        EmergencyRequest.aggregate([
          geoNear(),
          { $sort: { distanceMeters: 1 } },
          { $skip: (query.page - 1) * query.limit },
          { $limit: query.limit },
        ]),
        EmergencyRequest.aggregate([geoNear(), { $count: 'total' }]),
      ]);
      return pageResult({
        items: requests.map((request) => toProviderRequestDto(request, request.distanceMeters)),
        page: query.page,
        limit: query.limit,
        total: counted[0]?.total ?? 0,
      });
    },

    async getById(user, requestId) {
      const { request, owner } = await loadVisible(user, requestId);
      if (owner || isAdmin(user)) return toRequestDto(request);
      return toProviderRequestDto(request);
    },

    async update(user, requestId, input) {
      await expireDue();
      const request = await EmergencyRequest.findById(requestId);
      if (!request || request.requester.toString() !== user._id.toString()) {
        throw new ApiError(404, 'Emergency request not found');
      }
      if (!OPEN_REQUEST_STATUSES.includes(request.status)) {
        throw new ApiError(409, 'Request can no longer be updated');
      }
      if (input.quantity !== undefined && input.quantity < request.allocatedQuantity) {
        throw new ApiError(409, 'Quantity cannot be lower than the allocated quantity');
      }
      if (input.description !== undefined) request.description = input.description;
      if (input.address !== undefined) request.address = input.address;
      if (input.requiredBy !== undefined) request.requiredBy = input.requiredBy;
      if (input.expiresAt !== undefined) request.expiresAt = input.expiresAt;
      if (input.quantity !== undefined) request.quantity = input.quantity;
      if (input.longitude !== undefined) request.location = toGeoPoint(input);
      await request.save();
      const dto = toRequestDto(request);
      realtime.requestUpdated(dto);
      return dto;
    },

    async cancel(user, requestId, { reason: _reason } = {}) {
      await expireDue();
      const request = await EmergencyRequest.findById(requestId);
      if (!request) throw new ApiError(404, 'Emergency request not found');
      const owner = request.requester.toString() === user._id.toString();
      if (!owner && !isAdmin(user)) throw new ApiError(404, 'Emergency request not found');
      const updated = await withTransaction((session) =>
        closeRequest({ requestId: request._id, status: 'CANCELLED', session }),
      );
      const dto = toRequestDto(updated);
      realtime.requestCancelled(dto);
      return dto;
    },

    expireDue,
    loadVisible,
  };
}
