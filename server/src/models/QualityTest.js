import mongoose from 'mongoose';

const { Schema } = mongoose;

const schema = new Schema(
  {
    lot: { type: Schema.Types.ObjectId, ref: 'Lot', required: true, index: true },
    facility: { type: Schema.Types.ObjectId, ref: 'Facility', required: true },
    tester: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    stage: { type: String, enum: ['intake', 'chilling', 'processing', 'lab'], default: 'intake' },
    measurements: {
      fatPct: { type: Number, min: 0, max: 15 },
      snfPct: { type: Number, min: 0, max: 15 },
      proteinPct: { type: Number, min: 0, max: 10 },
      acidityPct: { type: Number, min: 0, max: 1 },
      temperatureC: { type: Number, min: -5, max: 60 },
      alcoholTest: { type: String, enum: ['pass', 'fail'] },
      antibiotic: { type: String, enum: ['negative', 'positive'] },
      adulterationDetected: { type: Boolean, default: false },
      notes: { type: String, maxlength: 500 },
    },
    result: { type: String, enum: ['accepted', 'conditional', 'rejected'], required: true, index: true },
    failures: [{ _id: false, code: String, message: String }],
    warnings: [{ _id: false, code: String, message: String }],
    testedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);
schema.index({ testedAt: -1 });
schema.index({ facility: 1, testedAt: -1 });

export const QualityTest = mongoose.model('QualityTest', schema);
