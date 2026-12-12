import { ApiError } from '../../utils/ApiError.js';
import { toGeoPoint } from '../../utils/geo.js';
import { BloodResource, IcuResource, OxygenResource } from '../resources/resource.models.js';
import { createRealtime } from '../realtime/realtime.js';
import { User } from '../users/user.model.js';
import { Provider } from './provider.model.js';

function toResourceDto(resource, type) {
  const base = { id: resource._id.toString(), providerId: resource.provider.toString() };
  if (type === 'BLOOD') {
    return {
      ...base,
      type,
      bloodGroup: resource.bloodGroup,
      availableUnits: resource.availableUnits,
      reservedUnits: resource.reservedUnits,
      expiresAt: resource.expiresAt?.toISOString?.() ?? null,
    };
  }
  if (type === 'OXYGEN') {
    return {
      ...base,
      type,
      supplyType: resource.supplyType,
      unit: resource.unit,
      availableQuantity: resource.availableQuantity,
      reservedQuantity: resource.reservedQuantity,
      capacity: resource.capacity ?? null,
      specifications: resource.specifications ?? '',
    };
  }
  return {
    ...base,
    type,
    availableBeds: resource.availableBeds,
    reservedBeds: resource.reservedBeds,
    totalBeds: resource.totalBeds,
    facilityCapabilities: resource.facilityCapabilities ?? [],
  };
}

async function resourcesFor(providerId) {
  const [blood, oxygen, icu] = await Promise.all([
    BloodResource.find({ provider: providerId }),
    OxygenResource.find({ provider: providerId }),
    IcuResource.find({ provider: providerId }),
  ]);
  return [
    ...blood.map((item) => toResourceDto(item, 'BLOOD')),
    ...oxygen.map((item) => toResourceDto(item, 'OXYGEN')),
    ...icu.map((item) => toResourceDto(item, 'ICU')),
  ];
}

export function toProviderDto(provider, resources = []) {
  return {
    id: provider._id.toString(),
    userId: provider.user.toString(),
    category: provider.category,
    name: provider.name,
    verificationStatus: provider.verificationStatus,
    verificationNote: provider.verificationNote ?? '',
    address: provider.address,
    location: {
      longitude: provider.location.coordinates[0],
      latitude: provider.location.coordinates[1],
    },
    documents: (provider.documents ?? []).map((document) => ({
      id: document._id.toString(),
      documentType: document.documentType,
      originalName: document.originalName,
      submittedAt: document.submittedAt?.toISOString?.() ?? null,
    })),
    resources,
    createdAt: provider.createdAt?.toISOString?.() ?? null,
    updatedAt: provider.updatedAt?.toISOString?.() ?? null,
  };
}

async function requireOwnProvider(user) {
  const provider = await Provider.findOne({ user: user._id });
  if (!provider) {
    throw new ApiError(404, 'Provider profile not found');
  }
  return provider;
}

function assertCategory(provider, allowed) {
  if (!allowed.includes(provider.category)) {
    throw new ApiError(409, 'This provider category cannot manage that resource');
  }
}

export function createProviderService({ realtime = createRealtime() } = {}) {
  function publishResource(provider, resource) {
    realtime.providerResourceUpdated({
      providerId: provider._id.toString(),
      userId: provider.user.toString(),
      resourceType: resource.type,
      resourceId: resource.id,
    });
  }

  return {
    async register(user, input) {
      if (user.role === 'ADMIN' || user.role === 'SUPER_ADMIN' || user.role === 'DONOR') {
        throw new ApiError(409, 'This account cannot register as a provider');
      }
      if (await Provider.findOne({ user: user._id })) {
        throw new ApiError(409, 'Provider profile already exists');
      }
      const provider = await Provider.create({
        user: user._id,
        category: input.category,
        name: input.name,
        address: input.address,
        location: toGeoPoint(input),
      });
      if (user.role === 'USER') {
        await User.updateOne({ _id: user._id }, { role: 'PROVIDER' });
        user.role = 'PROVIDER';
      }
      return toProviderDto(provider, []);
    },

    async getMine(user) {
      const provider = await requireOwnProvider(user);
      return toProviderDto(provider, await resourcesFor(provider._id));
    },

    async updateMine(user, input) {
      const provider = await requireOwnProvider(user);
      if (input.name) provider.name = input.name;
      if (input.address) provider.address = input.address;
      if (input.longitude !== undefined) provider.location = toGeoPoint(input);
      await provider.save();
      const dto = toProviderDto(provider, await resourcesFor(provider._id));
      realtime.providerAvailabilityUpdated(dto);
      return dto;
    },

    async addDocument(user, input) {
      const provider = await requireOwnProvider(user);
      provider.documents.push(input);
      if (provider.verificationStatus === 'REJECTED') provider.verificationStatus = 'PENDING';
      await provider.save();
      return toProviderDto(provider, await resourcesFor(provider._id));
    },

    async addBlood(user, input) {
      const provider = await requireOwnProvider(user);
      assertCategory(provider, ['HOSPITAL', 'BLOOD_BANK']);
      const resource = await BloodResource.create({
        provider: provider._id,
        bloodGroup: input.bloodGroup,
        availableUnits: input.availableUnits,
        expiresAt: input.expiresAt,
      });
      const dto = toResourceDto(resource, 'BLOOD');
      publishResource(provider, dto);
      return dto;
    },

    async updateBlood(user, resourceId, input) {
      const provider = await requireOwnProvider(user);
      const resource = await BloodResource.findOne({ _id: resourceId, provider: provider._id });
      if (!resource) throw new ApiError(404, 'Blood resource not found');
      if (input.availableUnits !== undefined) resource.availableUnits = input.availableUnits;
      if (input.expiresAt !== undefined) resource.expiresAt = input.expiresAt;
      await resource.save();
      const dto = toResourceDto(resource, 'BLOOD');
      publishResource(provider, dto);
      return dto;
    },

    async addOxygen(user, input) {
      const provider = await requireOwnProvider(user);
      assertCategory(provider, ['OXYGEN_SUPPLIER']);
      const resource = await OxygenResource.create({ provider: provider._id, ...input });
      const dto = toResourceDto(resource, 'OXYGEN');
      publishResource(provider, dto);
      return dto;
    },

    async updateOxygen(user, resourceId, input) {
      const provider = await requireOwnProvider(user);
      const resource = await OxygenResource.findOne({ _id: resourceId, provider: provider._id });
      if (!resource) throw new ApiError(404, 'Oxygen resource not found');
      if (input.availableQuantity !== undefined)
        resource.availableQuantity = input.availableQuantity;
      if (input.capacity !== undefined) resource.capacity = input.capacity;
      if (input.specifications !== undefined) resource.specifications = input.specifications;
      await resource.save();
      const dto = toResourceDto(resource, 'OXYGEN');
      publishResource(provider, dto);
      return dto;
    },

    async addIcu(user, input) {
      const provider = await requireOwnProvider(user);
      assertCategory(provider, ['HOSPITAL']);
      if (input.availableBeds > input.totalBeds) {
        throw new ApiError(400, 'Validation failed', [
          { field: 'availableBeds', message: 'Available beds cannot exceed total beds' },
        ]);
      }
      try {
        const resource = await IcuResource.create({ provider: provider._id, ...input });
        const dto = toResourceDto(resource, 'ICU');
        publishResource(provider, dto);
        return dto;
      } catch (error) {
        if (error?.code === 11000) throw new ApiError(409, 'ICU inventory already exists');
        throw error;
      }
    },

    async updateIcu(user, resourceId, input) {
      const provider = await requireOwnProvider(user);
      const resource = await IcuResource.findOne({ _id: resourceId, provider: provider._id });
      if (!resource) throw new ApiError(404, 'ICU resource not found');
      if (input.availableBeds !== undefined) resource.availableBeds = input.availableBeds;
      if (input.totalBeds !== undefined) resource.totalBeds = input.totalBeds;
      if (input.facilityCapabilities) resource.facilityCapabilities = input.facilityCapabilities;
      if (resource.availableBeds > resource.totalBeds) {
        throw new ApiError(400, 'Validation failed', [
          { field: 'availableBeds', message: 'Available beds cannot exceed total beds' },
        ]);
      }
      await resource.save();
      const dto = toResourceDto(resource, 'ICU');
      publishResource(provider, dto);
      return dto;
    },
  };
}
