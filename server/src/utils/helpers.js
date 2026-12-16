import mongoose from 'mongoose';
import { ApiError } from './ApiError.js';

export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export const ok = (res, data, meta, status = 200) =>
  res.status(status).json({ success: true, data, ...(meta ? { meta } : {}) });

export const isObjectId = (v) => mongoose.Types.ObjectId.isValid(v) && String(new mongoose.Types.ObjectId(v)) === String(v);

export function assertObjectId(id, label = 'id') {
  if (!isObjectId(id)) throw ApiError.badRequest(`Invalid ${label}`);
}

export const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
export const isNum = (n) => typeof n === 'number' && Number.isFinite(n);
export const clamp = (n, lo, hi) => Math.min(Math.max(n, lo), hi);

export const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Read ?page & ?limit (limit capped at 100). */
export function pageParams(query) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 20));
  return { page, limit, skip: (page - 1) * limit };
}

/** Run a paginated find + count in parallel. Always lean(): list endpoints never need documents. */
export async function paginate(model, filter, { query, sort = { createdAt: -1 }, populate, select } = {}) {
  const { page, limit, skip } = pageParams(query || {});
  let q = model.find(filter).sort(sort).skip(skip).limit(limit);
  if (select) q = q.select(select);
  if (populate) q = q.populate(populate);
  const [data, total] = await Promise.all([q.lean(), model.countDocuments(filter)]);
  return { data, meta: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) } };
}

export function dateRange(from, to, field = 'collectedAt') {
  const range = {};
  if (from) range.$gte = new Date(from);
  if (to) range.$lte = new Date(to);
  return Object.keys(range).length ? { [field]: range } : {};
}

export const startOfDay = (d = new Date()) => { const x = new Date(d); x.setUTCHours(0, 0, 0, 0); return x; };
export const daysAgo = (n) => new Date(Date.now() - n * 86400000);
