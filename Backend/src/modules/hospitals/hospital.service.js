import { ApiError } from '../../utils/ApiError.js';
import { Provider } from '../providers/provider.model.js';
import { User } from '../users/user.model.js';
import { FacilityAvailability } from './facility.model.js';
import { HospitalRequest } from './hospital-request.model.js';

function stockField(resourceType, unit) {
  if (resourceType === 'ICU') return 'icuAvailable';
  if (resourceType === 'GENERAL_WARD') return 'wardAvailable';
  return unit === 'LITER' ? 'oxygenLiters' : 'oxygenCylinders';
}

function assertUnit(resourceType, unit) {
  const expected = resourceType === 'OXYGEN' ? ['CYLINDER', 'LITER'] : ['BED'];
  if (!expected.includes(unit)) {
    throw new ApiError(400, 'Validation failed', [
      { field: 'unit', message: `Unit must be ${expected.join(' or ')}` },
    ]);
  }
}

function assertBedCounts(input) {
  if (input.icuAvailable > input.icuTotal) {
    throw new ApiError(400, 'Validation failed', [
      { field: 'icuAvailable', message: 'Available ICU beds cannot exceed total ICU beds' },
    ]);
  }
  if (input.wardAvailable > input.wardTotal) {
    throw new ApiError(400, 'Validation failed', [
      { field: 'wardAvailable', message: 'Available ward beds cannot exceed total ward beds' },
    ]);
  }
}

function toFacilityDto(facility, provider) {
  return {
    providerId: provider._id.toString(),
    name: provider.name,
    address: provider.address,
    verificationStatus: provider.verificationStatus,
    location: {
      longitude: provider.location.coordinates[0],
      latitude: provider.location.coordinates[1],
    },
    icu: { availableBeds: facility.icuAvailable, totalBeds: facility.icuTotal },
    generalWard: { availableBeds: facility.wardAvailable, totalBeds: facility.wardTotal },
    oxygen: { cylinders: facility.oxygenCylinders, liters: facility.oxygenLiters },
    updatedAt: facility.updatedAt?.toISOString?.() ?? null,
  };
}

function toTicketDto(ticket, { hospitalName, requesterName }) {
  return {
    id: ticket._id.toString(),
    providerId: ticket.provider.toString(),
    hospitalName: hospitalName ?? '',
    requesterName: requesterName ?? '',
    resourceType: ticket.resourceType,
    quantity: ticket.quantity,
    unit: ticket.unit,
    note: ticket.note ?? '',
    status: ticket.status,
    decisionReason: ticket.decisionReason ?? '',
    createdAt: ticket.createdAt?.toISOString?.() ?? null,
    updatedAt: ticket.updatedAt?.toISOString?.() ?? null,
  };
}

async function requireHospital(user) {
  const provider = await Provider.findOne({ user: user._id, category: 'HOSPITAL' });
  if (!provider) throw new ApiError(403, 'A hospital profile is required');
  return provider;
}

export function createHospitalService() {
  return {
    async publish(user, input) {
      assertBedCounts(input);
      const provider = await requireHospital(user);
      const facility = await FacilityAvailability.findOneAndUpdate(
        { provider: provider._id },
        {
          provider: provider._id,
          icuAvailable: input.icuAvailable,
          icuTotal: input.icuTotal,
          wardAvailable: input.wardAvailable,
          wardTotal: input.wardTotal,
          oxygenCylinders: input.oxygenCylinders,
          oxygenLiters: input.oxygenLiters,
        },
        { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
      );
      return toFacilityDto(facility, provider);
    },

    async mine(user) {
      const provider = await requireHospital(user);
      const facility = await FacilityAvailability.findOne({ provider: provider._id });
      if (!facility) throw new ApiError(404, 'Hospital availability has not been published');
      return toFacilityDto(facility, provider);
    },

    async listAvailability() {
      const facilities = await FacilityAvailability.find().sort({ updatedAt: -1 });
      const providers = await Provider.find({
        _id: { $in: facilities.map((facility) => facility.provider) },
        category: 'HOSPITAL',
      });
      const byId = new Map(providers.map((provider) => [provider._id.toString(), provider]));
      return {
        items: facilities
          .map((facility) => {
            const provider = byId.get(facility.provider.toString());
            return provider ? toFacilityDto(facility, provider) : null;
          })
          .filter(Boolean),
      };
    },

    async createRequest(user, input) {
      assertUnit(input.resourceType, input.unit);
      const provider = await Provider.findOne({ _id: input.providerId, category: 'HOSPITAL' });
      if (!provider) throw new ApiError(404, 'Hospital not found');
      if (provider.user.toString() === user._id.toString()) {
        throw new ApiError(409, 'A hospital cannot request its own availability');
      }
      const field = stockField(input.resourceType, input.unit);
      const facility = await FacilityAvailability.findOne({
        provider: provider._id,
        [field]: { $gte: input.quantity },
      });
      if (!facility) throw new ApiError(409, 'The hospital does not have enough available');
      const ticket = await HospitalRequest.create({
        requester: user._id,
        provider: provider._id,
        resourceType: input.resourceType,
        quantity: input.quantity,
        unit: input.unit,
        note: input.note ?? '',
      });
      return toTicketDto(ticket, { hospitalName: provider.name, requesterName: user.name ?? '' });
    },

    async listMine(user) {
      const tickets = await HospitalRequest.find({ requester: user._id }).sort({ createdAt: -1 }).limit(50);
      const providers = await Provider.find({ _id: { $in: tickets.map((ticket) => ticket.provider) } });
      const names = new Map(providers.map((provider) => [provider._id.toString(), provider.name]));
      return {
        items: tickets.map((ticket) =>
          toTicketDto(ticket, {
            hospitalName: names.get(ticket.provider.toString()) ?? '',
            requesterName: user.name ?? '',
          }),
        ),
      };
    },

    async listIncoming(user) {
      const provider = await requireHospital(user);
      const tickets = await HospitalRequest.find({ provider: provider._id }).sort({ createdAt: -1 }).limit(50);
      const users = await User.find({ _id: { $in: tickets.map((ticket) => ticket.requester) } });
      const names = new Map(users.map((person) => [person._id.toString(), person.name ?? '']));
      return {
        items: tickets.map((ticket) =>
          toTicketDto(ticket, {
            hospitalName: provider.name,
            requesterName: names.get(ticket.requester.toString()) ?? '',
          }),
        ),
      };
    },

    async decide(user, requestId, { decision, reason }) {
      const provider = await requireHospital(user);
      const ticket = await HospitalRequest.findOne({ _id: requestId, provider: provider._id });
      if (!ticket) throw new ApiError(404, 'Hospital request not found');
      if (decision === 'COMPLETE') {
        if (ticket.status !== 'ACCEPTED') {
          throw new ApiError(409, 'Only an accepted request can be completed');
        }
        const field = stockField(ticket.resourceType, ticket.unit);
        const facility = await FacilityAvailability.findOne({ provider: provider._id });
        if (!facility) throw new ApiError(404, 'Hospital availability has not been published');
        const totalField =
          ticket.resourceType === 'ICU'
            ? 'icuTotal'
            : ticket.resourceType === 'GENERAL_WARD'
              ? 'wardTotal'
              : null;
        facility[field] = Math.min(
          facility[field] + ticket.quantity,
          totalField ? facility[totalField] : facility[field] + ticket.quantity,
        );
        await facility.save();
        ticket.status = 'COMPLETED';
        ticket.decisionReason = reason ?? '';
        await ticket.save();
        return toTicketDto(ticket, { hospitalName: provider.name, requesterName: '' });
      }

      if (ticket.status !== 'PENDING') throw new ApiError(409, 'This request is no longer pending');

      if (decision === 'REJECT') {
        ticket.status = 'REJECTED';
        ticket.decisionReason = reason ?? '';
        await ticket.save();
        return toTicketDto(ticket, { hospitalName: provider.name, requesterName: '' });
      }

      const field = stockField(ticket.resourceType, ticket.unit);
      const facility = await FacilityAvailability.findOneAndUpdate(
        { provider: provider._id, [field]: { $gte: ticket.quantity } },
        { $inc: { [field]: -ticket.quantity } },
        { returnDocument: 'after' },
      );
      if (!facility) throw new ApiError(409, 'Not enough availability left to accept this request');

      const accepted = await HospitalRequest.findOneAndUpdate(
        { _id: ticket._id, status: 'PENDING' },
        { status: 'ACCEPTED', decisionReason: reason ?? '' },
        { returnDocument: 'after' },
      );
      if (!accepted) {
        await FacilityAvailability.updateOne(
          { provider: provider._id },
          { $inc: { [field]: ticket.quantity } },
        );
        throw new ApiError(409, 'This request is no longer pending');
      }
      return toTicketDto(accepted, { hospitalName: provider.name, requesterName: '' });
    },

    async cancel(user, requestId) {
      const ticket = await HospitalRequest.findOneAndUpdate(
        { _id: requestId, requester: user._id, status: 'PENDING' },
        { status: 'CANCELLED' },
        { returnDocument: 'after' },
      );
      if (!ticket) throw new ApiError(404, 'Pending hospital request not found');
      const provider = await Provider.findById(ticket.provider);
      return toTicketDto(ticket, { hospitalName: provider?.name ?? '', requesterName: user.name ?? '' });
    },
  };
}
