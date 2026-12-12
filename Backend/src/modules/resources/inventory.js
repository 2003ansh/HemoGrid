import { ApiError } from '../../utils/ApiError.js';
import { BloodResource, IcuResource, OxygenResource } from './resource.models.js';

const MODELS = {
  BLOOD: { model: BloodResource, available: 'availableUnits', reserved: 'reservedUnits' },
  OXYGEN: { model: OxygenResource, available: 'availableQuantity', reserved: 'reservedQuantity' },
  ICU: { model: IcuResource, available: 'availableBeds', reserved: 'reservedBeds' },
};

export async function reserveInventory({ resourceType, resourceId, quantity, session }) {
  const spec = MODELS[resourceType];
  const updated = await spec.model.findOneAndUpdate(
    { _id: resourceId, [spec.available]: { $gte: quantity } },
    { $inc: { [spec.available]: -quantity, [spec.reserved]: quantity } },
    { returnDocument: 'after', session },
  );
  if (!updated) {
    throw new ApiError(409, 'Insufficient resource quantity');
  }
  return updated;
}

export async function releaseInventory({ resourceType, resourceId, quantity, session }) {
  const spec = MODELS[resourceType];
  const updated = await spec.model.findOneAndUpdate(
    { _id: resourceId, [spec.reserved]: { $gte: quantity } },
    { $inc: { [spec.available]: quantity, [spec.reserved]: -quantity } },
    { returnDocument: 'after', session },
  );
  if (!updated) {
    throw new ApiError(409, 'Reserved quantity could not be released');
  }
  return updated;
}
