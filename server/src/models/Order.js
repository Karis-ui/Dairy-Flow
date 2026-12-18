import mongoose from 'mongoose';
import { PRODUCT_TYPES } from '../config/constants.js';

const { Schema } = mongoose;

const schema = new Schema(
  {
    code: { type: String, required: true, unique: true },
    retailer: { type: Schema.Types.ObjectId, ref: 'Facility', required: true },
    processor: { type: Schema.Types.ObjectId, ref: 'Facility', required: true },
    items: [{ _id: false, product: { type: String, enum: PRODUCT_TYPES }, quantity: Number, unit: String }],
    allocations: [{ _id: false, productLot: { type: Schema.Types.ObjectId, ref: 'ProductLot' }, product: String, quantity: Number }],
    status: { type: String, enum: ['placed', 'accepted', 'dispatched', 'delivered', 'cancelled'], default: 'placed', index: true },
    notes: { type: String, maxlength: 500 },
    placedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    acceptedAt: Date,
    dispatchedAt: Date,
    deliveredAt: Date,

    totalMinor: { type: Number, default: 0 },
    payment: {
      status: {
        type: String,
        enum: ['unpaid', 'pending', 'paid', 'failed', 'reconciled'],
        default: 'unpaid',
        index: true,
      },
      method: { type: String, enum: ['mpesa_c2b', 'mpesa_stk', 'cash'], default: 'mpesa_c2b' },
      transId: { type: String, index: true, unique:true},     
      amountMinor: Number,                         
      billRefNumber: String,                       
      msisdn: String,                            
      paidAt: Date,
      reconcileNote: String,

      checkoutRequestId:{type: String,index:true, sparse:true},
      merchantRequestId: String,
      stkInitiatedAt: Date,
      stkResultCode: Number,
      stkResultDesc: String,
      stkPhone: String,
    },
  },
  { timestamps: true },
);

schema.index({ retailer: 1, createdAt: -1 });
schema.index({ processor: 1, createdAt: -1 });

schema.index({ 'payment.transId': 1 }, { unique: true, sparse: true });
schema.index({ 'payment.status': 1, createdAt: -1 });
schema.index({ 'payment.checkoutRequestId': 1 }, {unique: true,sparse:true});

export const Order = mongoose.model('Order', schema);