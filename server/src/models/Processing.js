import mongoose from 'mongoose';
import { PRODUCT_TYPES } from '../config/constants.js';

const { Schema } = mongoose;

const batchSchema = new Schema(
  {
    code: { type: String, required: true, unique: true },
    facility: { type: Schema.Types.ObjectId, ref: 'Facility', required: true },
    operator: { type: Schema.Types.ObjectId, ref: 'User' },
    inputs: [{ _id: false, lot: { type: Schema.Types.ObjectId, ref: 'Lot' }, tank: { type: Schema.Types.ObjectId, ref: 'Tank', default: null }, volumeL: Number }],
    totalInputL: { type: Number, required: true },
    product: { type: String, enum: PRODUCT_TYPES, required: true },
    process: { pasteurisationTempC: Number, holdSeconds: Number },
    status: { type: String, enum: ['in_progress', 'completed'], default: 'in_progress', index: true },
    startedAt: { type: Date, default: Date.now },
    completedAt: Date,
    outputs: [{ _id: false, productLot: { type: Schema.Types.ObjectId, ref: 'ProductLot' }, quantity: Number, unit: String }],
    yieldPct: Number,
  },
  { timestamps: true },
);
batchSchema.index({ facility: 1, startedAt: -1 });
export const ProcessingBatch = mongoose.model('ProcessingBatch', batchSchema);

const productLotSchema = new Schema(
  {
    code: { type: String, required: true, unique: true },
    batch: { type: Schema.Types.ObjectId, ref: 'ProcessingBatch', required: true, index: true },
    facility: { type: Schema.Types.ObjectId, ref: 'Facility', required: true },
    product: { type: String, enum: PRODUCT_TYPES, required: true },
    quantity: { type: Number, required: true, min: 0 },
    remaining: { type: Number, required: true, min: 0 },
    unit: { type: String, enum: ['L', 'kg', 'packs'], required: true },
    priceMinor:{type:Number,required:true,min:0},
    producedAt: { type: Date, default: Date.now },
    expiryDate: { type: Date, required: true },
    status: { type: String, enum: ['available', 'depleted', 'recalled'], default: 'available' },
  },
  { timestamps: true },
);
productLotSchema.index({ facility: 1, product: 1, status: 1, expiryDate: 1 });
export const ProductLot = mongoose.model('ProductLot', productLotSchema);
