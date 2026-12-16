import mongoose from 'mongoose';

const { Schema } = mongoose;

const schema = new Schema(
  {
    memberNo: { type: String, required: true, unique: true },
    name: { type: String, required: true, trim: true, maxlength: 120, index: true },
    phone: { type: String, required: true, unique: true, trim: true },
    location: { county: String, ward: String, village: String },
    herdSize: { type: Number, min: 0, default: 0 },
    collectionPoint: { type: Schema.Types.ObjectId, ref: 'Facility', index: true },
    payment: {
      method: { type: String, enum: ['mpesa', 'bank'], default: 'mpesa' },
      account: { type: String, trim: true },
    },
    advanceBalanceMinor: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: ['active', 'suspended'], default: 'active', index: true },
    joinedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

export const Farmer = mongoose.model('Farmer', schema);
