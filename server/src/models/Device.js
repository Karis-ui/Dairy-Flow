import mongoose from 'mongoose';

const { Schema } = mongoose;

/** A temperature logger bound to exactly one tank. It can only ever write readings for that tank. */
const schema = new Schema(
  {
    tank: { type: Schema.Types.ObjectId, ref: 'Tank', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    keyPrefix: { type: String, required: true, unique: true },
    keyHash: { type: String, required: true, select: false },
    status: { type: String, enum: ['active', 'revoked'], default: 'active' },
    lastSeenAt: Date,
    lastIp: String,
    readingsCount: { type: Number, default: 0 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    revokedAt: Date,
  },
  { timestamps: true },
);

export const Device = mongoose.model('Device', schema);
