import mongoose from 'mongoose';

const { Schema } = mongoose;

const schema = new Schema(
  {
    facility: { type: Schema.Types.ObjectId, ref: 'Facility', required: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    capacityL: { type: Number, required: true, min: 1 },
    status: { type: String, enum: ['active', 'maintenance'], default: 'active' },
    health: { type: String, enum: ['ok', 'warning', 'critical', 'unknown'], default: 'unknown' },
    lastReading: { tempC: Number, at: Date },
  },
  { timestamps: true },
);
schema.index({ facility: 1, name: 1 }, { unique: true });

export const Tank = mongoose.model('Tank', schema);
