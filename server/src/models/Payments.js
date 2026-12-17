import mongoose from 'mongoose';

const { Schema } = mongoose;

const cycleSchema = new Schema(
  {
    code: { type: String, required: true, unique: true },
    periodStart: { type: Date, required: true },
    periodEnd: { type: Date, required: true },
    status: { type: String, enum: ['draft', 'pending_approval', 'approved', 'paid', 'cancelled'], default: 'draft', index: true },
    totals: {
      farmers: { type: Number, default: 0 },
      volumeL: { type: Number, default: 0 },
      grossMinor: { type: Number, default: 0 },
      deductionsMinor: { type: Number, default: 0 },
      netMinor: { type: Number, default: 0 },
    },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    submittedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    paidBy: { type: Schema.Types.ObjectId, ref: 'User' },
    approvedAt: Date,
    paidAt: Date,
    notes: { type: String, maxlength: 500 },
  },
  { timestamps: true },
);
export const PayCycle = mongoose.model('PayCycle', cycleSchema);

const paymentSchema = new Schema(
  {
    cycle: { type: Schema.Types.ObjectId, ref: 'PayCycle', required: true },
    farmer: { type: Schema.Types.ObjectId, ref: 'Farmer', required: true },
    lots: [{ type: Schema.Types.ObjectId, ref: 'Lot' }],
    volumeL: Number,
    avgFatPct: Number,
    grossMinor: { type: Number, required: true },
    deductions: [{ _id: false, type: { type: String, enum: ['advance', 'levy'] }, amountMinor: Number, note: String }],
    netMinor: { type: Number, required: true },
    status: {type:String, enum: ['pending', 'processing', 'failed','paid','pending_reconcile'], default: 'pending', index: true }, // for B2C M-Pesa callback
    conversationId: String,
    originatorConversationId: String,
    retryable:{type:Boolean,default:false},
    callbackReceivedAt: Date,
    reconcileReason: String,
    providerRef: String,
    paidAt: Date,
    failureReason: String,
  },
  { timestamps: true },
);
paymentSchema.index({ cycle: 1, farmer: 1 }, { unique: true });
paymentSchema.index({ farmer: 1, createdAt: -1 });
paymentSchema.index({ conversationId: 1 }, { unique: true, sparse: true });
paymentSchema.index({ status: 1, cycle: 1 });

export const Payment = mongoose.model('Payment', paymentSchema);
