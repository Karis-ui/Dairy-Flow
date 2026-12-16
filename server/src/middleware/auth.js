import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/helpers.js';
import { User } from '../models/User.js';
import { hasPermission } from '../services/rbac.service.js';

export function signAccessToken(user) {
  return jwt.sign({ role: user.role }, env.JWT_ACCESS_SECRET, {
    subject: String(user._id),
    expiresIn: env.ACCESS_TOKEN_TTL,
    algorithm: 'HS256',
    issuer: 'dairytrace',
  });
}

/** Verifies the bearer token, then loads the user so disabled accounts and role changes apply immediately. */
export const authenticate = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) throw ApiError.unauthorized();
  let payload;
  try {
    payload = jwt.verify(header.slice(7), env.JWT_ACCESS_SECRET, { algorithms: ['HS256'], issuer: 'dairytrace' });
  } catch (err) {
    throw new ApiError(401, err.name === 'TokenExpiredError' ? 'TOKEN_EXPIRED' : 'UNAUTHORIZED', 'Your session has expired. Sign in again.');
  }
  const user = await User.findById(payload.sub).select('role facility farmer status name email').lean();
  if (!user || user.status !== 'active') throw ApiError.unauthorized('This account is not active');
  req.user = {
    id: String(user._id),
    role: user.role,
    name: user.name,
    email: user.email,
    facility: user.facility ? String(user.facility) : null,
    farmer: user.farmer ? String(user.farmer) : null,
  };
  next();
});

/** Require at least one of the listed permissions. */
export const can = (...perms) => (req, _res, next) => {
  if (!req.user) return next(ApiError.unauthorized());
  if (perms.some((p) => hasPermission(req.user.role, p))) return next();
  next(ApiError.forbidden());
};

/**
 * Facility scoping: admin, finance and inspectors see everything; facility-bound roles only their own.
 * Returns a Mongo filter fragment for the given field(s).
 */
export function facilityScope(req, ...fields) {
  const { role, facility } = req.user;
  if (['admin', 'finance', 'inspector'].includes(role)) return {};
  if (!facility) return { _id: null }; // misconfigured account sees nothing
  const f = fields.length ? fields : ['facility'];
  return f.length === 1 ? { [f[0]]: facility } : { $or: f.map((x) => ({ [x]: facility })) };
}
