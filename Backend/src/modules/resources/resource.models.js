import { Schema, model } from 'mongoose';
import { BLOOD_GROUPS, OXYGEN_UNITS } from '../../constants.js';

const bloodSchema = new Schema(
  {
    provider: { type: Schema.Types.ObjectId, ref: 'Provider', required: true, index: true },
    bloodGroup: { type: String, enum: BLOOD_GROUPS, required: true },
    availableUnits: { type: Number, required: true, min: 0 },
    reservedUnits: { type: Number, required: true, min: 0, default: 0 },
    expiresAt: { type: Date },
  },
  { timestamps: true },
);

const oxygenSchema = new Schema(
  {
    provider: { type: Schema.Types.ObjectId, ref: 'Provider', required: true, index: true },
    supplyType: { type: String, required: true, maxlength: 80 },
    unit: { type: String, enum: OXYGEN_UNITS, required: true },
    availableQuantity: { type: Number, required: true, min: 0 },
    reservedQuantity: { type: Number, required: true, min: 0, default: 0 },
    capacity: { type: Number, min: 0 },
    specifications: { type: String, maxlength: 500, default: '' },
  },
  { timestamps: true },
);

const icuSchema = new Schema(
  {
    provider: { type: Schema.Types.ObjectId, ref: 'Provider', required: true, unique: true },
    availableBeds: { type: Number, required: true, min: 0 },
    reservedBeds: { type: Number, required: true, min: 0, default: 0 },
    totalBeds: { type: Number, required: true, min: 0 },
    facilityCapabilities: { type: [String], default: [] },
  },
  { timestamps: true },
);

export const BloodResource = model('BloodResource', bloodSchema, 'blood_resources');
export const OxygenResource = model('OxygenResource', oxygenSchema, 'oxygen_resources');
export const IcuResource = model('IcuResource', icuSchema, 'icu_resources');
