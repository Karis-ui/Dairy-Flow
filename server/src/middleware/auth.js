import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/helpers.js';
import { hasPermission } from '../services/rbac.service.js';
import { User } from '../models/User.js';

export function signAccessToken(user) {
  return jwt.sign({ role: user.role }, env.JWT_ACCESS_SECRET, {
    subject: String(user._id),
    expiresIn: env.ACCESS_TOKEN_TTL,
    algorithm: 'HS256',
    issuer: 'dairytrace',
  });
}

export const authenticate = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) throw ApiError.unauthorized();

  let payload;
  try {
    payload = jwt.verify(header.slice(7), env.JWT_ACCESS_SECRET, {
      algorithms: ['HS256'],
      issuer: 'dairytrace',
    });
  } catch (err) {
    throw new ApiError(
      401,
      err.name === 'TokenExpiredError' ? 'TOKEN_EXPIRED' : 'UNAUTHORIZED',
      'Your session has expired. Sign in again.',
    );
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
  if (perms.some((permission) => hasPermission(req.user.role, permission))) return next();
  next(ApiError.forbidden());
};

export function facilityScope(req, ...fields) {
  const { role, facility } = req.user;
  if (['admin', 'finance', 'inspector'].includes(role)) return {};
  if (!facility) return { _id: null };
  const scopeFields = fields.length ? fields : ['facility'];
  return scopeFields.length === 1
    ? { [scopeFields[0]]: facility }
    : { $or: scopeFields.map((field) => ({ [field]: facility })) };
}

export const requireAuth = authenticate;

export const requireRole = (...roles) => (req, _res, next) => {
  if (!req.user) return next(ApiError.unauthorized());
  if (req.user.role === 'admin' || roles.includes(req.user.role)) return next();
  next(ApiError.forbidden());
};
