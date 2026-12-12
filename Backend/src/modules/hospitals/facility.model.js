import { Schema, model } from 'mongoose';

const facilitySchema = new Schema(
  {
    provider: { type: Schema.Types.ObjectId, ref: 'Provider', required: true, unique: true },
    icuAvailable: { type: Number, required: true, min: 0 },
    icuTotal: { type: Number, required: true, min: 0 },
    wardAvailable: { type: Number, required: true, min: 0 },
    wardTotal: { type: Number, required: true, min: 0 },
    oxygenCylinders: { type: Number, required: true, min: 0 },
    oxygenLiters: { type: Number, required: true, min: 0 },
  },
  { timestamps: true },
);

export const FacilityAvailability = model('FacilityAvailability', facilitySchema, 'facility_availability');
