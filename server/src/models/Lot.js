import mongoose from 'mongoose';

const { Schema } = mongoose;

/** One farmer delivery. The lot code is the traceability key from farm to shelf. */
const schema = new Schema(
  {
    code: { type: String, required: true, unique: true },
    farmer: { type: Schema.Types.ObjectId, ref: 'Farmer', required: true },
    facility: { type: Schema.Types.ObjectId, ref: 'Facility', required: true },
    collectedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    volumeL: { type: Number, required: true, min: 0.1, max: 50000 },
    collectedAt: { type: Date, required: true },
    session: { type: String, enum: ['morning', 'evening'], required: true },
    temperatureC: Number,
    clientRef: { type: String, maxlength: 64 },
    status: { type: String, enum: ['pending_test', 'accepted', 'conditional', 'rejected'], default: 'pending_test' },
    fatPct: Number,
    snfPct: Number,
    pricePerL: Number,
    amountMinor: { type: Number, default: 0 },
    paymentStatus: { type: String, enum: ['unpaid', 'in_cycle', 'paid'], default: 'unpaid' },
    cycle: { type: Schema.Types.ObjectId, ref: 'PayCycle' },
  },
  { timestamps: true },
);
schema.index({ collectedAt: -1 });
schema.index({ farmer: 1, collectedAt: -1 });
schema.index({ facility: 1, collectedAt: -1 });
schema.index({ status: 1, paymentStatus: 1, collectedAt: 1 });
// Offline sync idempotency: the same device submission can never create two lots.
schema.index({ clientRef: 1, collectedBy: 1 }, { unique: true, partialFilterExpression: { clientRef: { $type: 'string' } } });

export const Lot = mongoose.model('Lot', schema);
