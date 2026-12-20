import mongoose from 'mongoose';
import { SELF_SERVICE_ROLES } from '../config/constants.js';

const { Schema } = mongoose;

const schema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, lowercase: true, trim: true, maxlength: 160 },
    phone: { type: String, required: true, trim: true, maxlength: 20 },
    role: { type: String, enum: SELF_SERVICE_ROLES, required: true },
    facility: { type: Schema.Types.ObjectId, ref: 'Facility', required: true },
    farmer: { type: Schema.Types.ObjectId, ref: 'Farmer' },
    tokenHash: { type: String, required: true, unique: true, select: false },
    status: { type: String, enum: ['pending', 'accepted', 'delivery_failed', 'revoked'], default: 'pending', index: true },
    expiresAt: { type: Date, required: true, index: true },
    invitedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    acceptedAt: Date,
  },
  { timestamps: true },
);

export const Invitation = mongoose.model('Invitation', schema);
