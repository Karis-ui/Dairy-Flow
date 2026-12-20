import mongoose from 'mongoose';
import { SELF_SERVICE_ROLES } from '../config/constants.js';

const { Schema } = mongoose;

const schema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, lowercase: true, trim: true, maxlength: 160, unique: true },
    phone: { type: String, required: true, trim: true, maxlength: 20 },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: SELF_SERVICE_ROLES, required: true },
    facility: { type: Schema.Types.ObjectId, ref: 'Facility' },
    farmer: { type: Schema.Types.ObjectId, ref: 'Farmer' },
    status: { type: String, enum: ['awaiting_verification', 'pending', 'approved', 'rejected', 'expired'], default: 'awaiting_verification', index: true },
    otpHash: { type: String, select: false },
    otpExpiresAt: Date,
    otpSentAt: Date,
    failedOtpAttempts: { type: Number, default: 0 },
    verifiedAt: Date,
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: Date,
  },
  { timestamps: true },
);

schema.index({ phone: 1, otpSentAt: -1 });

export const RegistrationRequest = mongoose.model('RegistrationRequest', schema);
