import mongoose from 'mongoose';

const { Schema } = mongoose;

/** Append-only, hash-chained event log. Each event commits to the one before it (see trace.service). */
const eventSchema = new Schema(
  {
    subjectType: { type: String, enum: ['lot', 'product'], required: true },
    subjectCode: { type: String, required: true },
    seq: { type: Number, required: true },
    type: { type: String, required: true },
    at: { type: Date, required: true },
    facility: { type: Schema.Types.ObjectId, ref: 'Facility' },
    actor: { type: Schema.Types.ObjectId, ref: 'User' },
    data: { type: Schema.Types.Mixed, default: {} },
    prevHash: { type: String, default: '' },
    hash: { type: String, required: true },
  },
  { timestamps: false, versionKey: false },
);
eventSchema.index({ subjectCode: 1, seq: 1 }, { unique: true });
export const TraceEvent = mongoose.model('TraceEvent', eventSchema);

const alertSchema = new Schema(
  {
    type: { type: String, enum: ['cold_chain', 'quality', 'transfer_variance'], required: true },
    severity: { type: String, enum: ['warning', 'critical'], required: true },
    status: { type: String, enum: ['open', 'acknowledged', 'resolved'], default: 'open' },
    title: { type: String, required: true },
    message: String,
    tank: { type: Schema.Types.ObjectId, ref: 'Tank' },
    facility: { type: Schema.Types.ObjectId, ref: 'Facility' },
    lotCode: String,
    peakTempC: Number,
    firstSeenAt: { type: Date, default: Date.now },
    lastSeenAt: { type: Date, default: Date.now },
    ackedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    ackedAt: Date,
    resolvedAt: Date,
  },
  { timestamps: true },
);
alertSchema.index({ status: 1, lastSeenAt: -1 });
alertSchema.index({ tank: 1, status: 1 });
export const Alert = mongoose.model('Alert', alertSchema);

const auditSchema = new Schema(
  {
    at: { type: Date, default: Date.now },
    actor: { type: Schema.Types.ObjectId, ref: 'User' },
    actorName: String,
    role: String,
    action: { type: String, required: true },
    entity: String,
    entityId: String,
    meta: Schema.Types.Mixed,
    ip: String,
    requestId: String,
  },
  { versionKey: false },
);
auditSchema.index({ at: -1 });
auditSchema.index({ actor: 1, at: -1 });
export const AuditLog = mongoose.model('AuditLog', auditSchema);
