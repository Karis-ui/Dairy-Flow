import mongoose from 'mongoose';
import { ROLE_LIST } from '../config/constants.js';

const { Schema } = mongoose;

const schema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 160 },
    phone: { type: String, trim: true, maxlength: 20 },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLE_LIST, required: true, index: true },
    facility: { type: Schema.Types.ObjectId, ref: 'Facility' },
    farmer: { type: Schema.Types.ObjectId, ref: 'Farmer' },
    status: { type: String, enum: ['active', 'disabled'], default: 'active', index: true },
    failedLogins: { type: Number, default: 0 },
    lockUntil: Date,
    lastLoginAt: Date,
    passwordChangedAt: Date,
    mustChangePassword: { type: Boolean, default: false },
    locale: { type: String, enum: ['en', 'sw'], default: 'en' },
  },
  {
    timestamps: true,
    toJSON: { transform: (_d, r) => { delete r.passwordHash; delete r.__v; delete r.failedLogins; delete r.lockUntil; return r; } },
  },
);

export const User = mongoose.model('User', schema);
