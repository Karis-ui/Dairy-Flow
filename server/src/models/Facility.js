import mongoose from 'mongoose';
import { FACILITY_TYPES } from '../config/constants.js';

const { Schema } = mongoose;

const schema = new Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, maxlength: 20 },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    type: { type: String, enum: FACILITY_TYPES, required: true, index: true },
    location: { county: String, address: String, lat: Number, lng: Number },
    capacityL: { type: Number, min: 0 },
    contact: { name: String, phone: String },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
  },
  { timestamps: true },
);

export const Facility = mongoose.model('Facility', schema);
