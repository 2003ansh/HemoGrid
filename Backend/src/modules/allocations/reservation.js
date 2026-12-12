import mongoose from 'mongoose';
import { ApiError } from '../../utils/ApiError.js';
import { Allocation } from './allocation.model.js';
import { EmergencyRequest } from '../emergency-requests/request.model.js';
import { OPEN_REQUEST_STATUSES } from '../../constants.js';
import { fulfillmentStatus } from '../emergency-requests/request-transitions.js';
import { releaseInventory, reserveInventory } from '../resources/inventory.js';

export async function withTransaction(work) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

export async function releaseReservations(requestId, session) {
  const allocations = await Allocation.find({ request: requestId, status: 'RESERVED' }).session(
    session,
  );
  for (const allocation of allocations) {
    await releaseInventory({
      resourceType: allocation.resourceType,
      resourceId: allocation.resourceId,
      quantity: allocation.quantity,
      session,
    });
    allocation.status = 'RELEASED';
    await allocation.save({ session });
  }
}

export async function closeRequest({ requestId, status, session }) {
  const request = await EmergencyRequest.findOneAndUpdate(
    { _id: requestId, status: { $in: OPEN_REQUEST_STATUSES } },
    { $set: { status } },
    { returnDocument: 'after', session },
  );
  if (!request) {
    throw new ApiError(409, 'Request status cannot change that way');
  }
  await releaseReservations(requestId, session);
  if (status === 'CANCELLED' || status === 'EXPIRED') {
    request.allocatedQuantity = 0;
    await request.save({ session });
  }
  return request;
}

export async function reserveForRequest({
  requestId,
  providerId,
  resourceType,
  resourceId,
  quantity,
  session,
}) {
  const request = await EmergencyRequest.findOne({ _id: requestId }).session(session);
  if (
    !request ||
    !OPEN_REQUEST_STATUSES.includes(request.status) ||
    request.expiresAt <= new Date()
  ) {
    throw new ApiError(409, 'Request is not open for allocation');
  }
  const remaining = request.quantity - request.allocatedQuantity;
  if (quantity > remaining) {
    throw new ApiError(409, 'Quantity exceeds the remaining request');
  }

  await reserveInventory({ resourceType, resourceId, quantity, session });
  const nextAllocated = request.allocatedQuantity + quantity;
  request.allocatedQuantity = nextAllocated;
  request.status = fulfillmentStatus(nextAllocated, request.quantity);
  await request.save({ session });
  const [allocation] = await Allocation.create(
    [
      {
        request: requestId,
        provider: providerId,
        resourceType,
        resourceId,
        decision: 'ACCEPTED',
        quantity,
        status: 'RESERVED',
      },
    ],
    { session },
  );
  return { request, allocation };
}
