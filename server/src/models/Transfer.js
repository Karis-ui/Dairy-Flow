import mongoose from 'mongoose';

const { Schema } = mongoose;

const schema = new Schema(
  {
    code: { type: String, required: true, unique: true },
    from: { type: Schema.Types.ObjectId, ref: 'Facility', required: true },
    to: { type: Schema.Types.ObjectId, ref: 'Facility', required: true },
    toTank: { type: Schema.Types.ObjectId, ref: 'Tank', default: null },
    items: [{ _id: false, lot: { type: Schema.Types.ObjectId, ref: 'Lot' }, tank: { type: Schema.Types.ObjectId, ref: 'Tank', default: null }, volumeL: Number }],
    totalVolumeL: { type: Number, required: true },
    vehicle: { type: String, trim: true, maxlength: 20 },
    driver: { type: String, trim: true, maxlength: 80 },
    dispatchedAt: { type: Date, required: true },
    dispatchTempC: Number,
    status: { type: String, enum: ['in_transit', 'received', 'disputed'], default: 'in_transit', index: true },
    receivedAt: Date,
    receivedVolumeL: Number,
    varianceL: Number,
    receiveTempC: Number,
    notes: { type: String, maxlength: 500 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    receivedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);
schema.index({ from: 1, dispatchedAt: -1 });
schema.index({ to: 1, dispatchedAt: -1 });

export const Transfer = mongoose.model('Transfer', schema);
