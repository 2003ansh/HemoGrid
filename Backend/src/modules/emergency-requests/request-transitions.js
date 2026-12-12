import { ApiError } from '../../utils/ApiError.js';

const TRANSITIONS = {
  PENDING: ['MATCHING', 'PARTIALLY_FULFILLED', 'FULFILLED', 'CANCELLED', 'EXPIRED'],
  MATCHING: ['PARTIALLY_FULFILLED', 'FULFILLED', 'CANCELLED', 'EXPIRED'],
  PARTIALLY_FULFILLED: ['MATCHING', 'FULFILLED', 'CANCELLED', 'EXPIRED'],
  FULFILLED: [],
  CANCELLED: [],
  EXPIRED: [],
};

export function canTransition(from, to) {
  return TRANSITIONS[from]?.includes(to) ?? false;
}

export function assertTransition(from, to) {
  if (!canTransition(from, to)) {
    throw new ApiError(409, 'Request status cannot change that way', [
      { field: 'status', message: `${from} cannot move to ${to}` },
    ]);
  }
}

export function fulfillmentStatus(allocatedQuantity, quantity) {
  if (allocatedQuantity <= 0) {
    return 'MATCHING';
  }
  if (allocatedQuantity >= quantity) {
    return 'FULFILLED';
  }
  return 'PARTIALLY_FULFILLED';
}
