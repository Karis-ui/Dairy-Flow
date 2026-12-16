import mongoose from 'mongoose';

const { Schema } = mongoose;

const schema = new Schema({
  tank: { type: Schema.Types.ObjectId, ref: 'Tank', required: true },
  tempC: { type: Number, required: true, min: -10, max: 60 },
  at: { type: Date, required: true },
  source: { type: String, enum: ['manual', 'sensor'], default: 'manual' },
  recordedBy: { type: Schema.Types.ObjectId, ref: 'User' },
});
schema.index({ tank: 1, at: -1 });
// Keep raw readings for 180 days; alerts and lot events keep the long-term record.
schema.index({ at: 1 }, { expireAfterSeconds: 180 * 86400 });

export const TankReading = mongoose.model('TankReading', schema);
