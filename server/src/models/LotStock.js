import mongoose from 'mongoose';

const { Schema } = mongoose;

/** Where each lot's remaining litres currently sit. Moves are atomic conditional $inc updates. */
const schema = new Schema(
  {
    lot: { type: Schema.Types.ObjectId, ref: 'Lot', required: true },
    facility: { type: Schema.Types.ObjectId, ref: 'Facility', required: true },
    tank: { type: Schema.Types.ObjectId, ref: 'Tank', default: null },
    volumeL: { type: Number, required: true, min: 0 },
  },
  { timestamps: true },
);
schema.index({ lot: 1, facility: 1, tank: 1 }, { unique: true });
schema.index({ facility: 1, volumeL: 1 });
schema.index({ tank: 1 });

export const LotStock = mongoose.model('LotStock', schema);
