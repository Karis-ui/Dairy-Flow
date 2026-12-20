import { Router } from 'express';
import { env } from '../config/env.js';
import { validate } from '../middleware/validate.js';
import { authenticate } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { asyncHandler, ok, assertObjectId } from '../utils/helpers.js';
import { ApiError } from '../utils/ApiError.js';
import { auth as s } from '../validators/schemas.js';
import * as svc from '../services/auth.service.js';
import { permissionsFor } from '../services/rbac.service.js';
import { User } from '../models/User.js';
import { Facility } from '../models/Facility.js';
import { audit } from '../services/audit.service.js';
import {
  acceptInvitation,
  beginRegistration,
  getInvitation,
  resendRegistrationCode,
  verifyRegistration,
} from '../services/onboarding.service.js';

const router = Router();
const COOKIE = 'dt_rt';
const cookieOpts = (expires) => ({
  httpOnly: true, secure: env.cookieSecure || env.COOKIE_SAMESITE === 'none', sameSite: env.COOKIE_SAMESITE,
  path: '/api/v1/auth', ...(expires ? { expires } : {}),
});
const ctx = (req) => ({ ip: req.ip, userAgent: req.headers['user-agent'] });

/** Cookie-authenticated endpoints require a custom header, which a cross-site form post cannot set. */
const csrfGuard = (req, _res, next) =>
  req.headers['x-requested-with'] === 'dairytrace' ? next() : next(new ApiError(403, 'CSRF', 'Missing request header'));

async function publicUser(u) {
  const doc = u.populate ? await u.populate('facility', 'name code type') : u;
  const o = doc.toJSON ? doc.toJSON() : doc;
  return {
    id: String(o._id), name: o.name, email: o.email, phone: o.phone, role: o.role, locale: o.locale,
    facility: o.facility ? { id: String(o.facility._id), name: o.facility.name, code: o.facility.code, type: o.facility.type } : null,
    farmer: o.farmer ? String(o.farmer) : null, mustChangePassword: !!o.mustChangePassword, permissions: permissionsFor(o.role),
  };
}

const session = async (res, result) => {
  res.cookie(COOKIE, result.refreshToken, cookieOpts(result.refreshExpiresAt));
  return { accessToken: result.accessToken, user: await publicUser(result.user) };
};

router.get('/registration-options', asyncHandler(async (_req, res) => {
  const facilities = await Facility.find({ status: 'active' }).select('name code type').sort({ type: 1, name: 1 }).lean();
  ok(res, facilities);
}));

router.post('/register', authLimiter, validate({ body: s.register }), asyncHandler(async (req, res) => {
  ok(res, await beginRegistration(req.body), undefined, 202);
}));

router.post('/register/verify', authLimiter, validate({ body: s.verifyRegistration }), asyncHandler(async (req, res) => {
  ok(res, await verifyRegistration(req.body.registrationId, req.body.code), undefined, 202);
}));

router.post('/register/resend', authLimiter, validate({ body: s.resendRegistrationCode }), asyncHandler(async (req, res) => {
  ok(res, await resendRegistrationCode(req.body.registrationId), undefined, 202);
}));

router.get('/invitations', authLimiter, validate({ query: s.invitationToken }), asyncHandler(async (req, res) => {
  ok(res, await getInvitation(req.query.token));
}));

router.post('/invitations/accept', authLimiter, validate({ body: s.acceptInvitation }), asyncHandler(async (req, res) => {
  ok(res, await acceptInvitation(req.body.token, req.body.password), undefined, 201);
}));

router.post('/login', authLimiter, validate({ body: s.login }), asyncHandler(async (req, res) => {
  const result = await svc.login(req.body.email, req.body.password, ctx(req));
  req.user = { id: String(result.user._id), name: result.user.name, role: result.user.role };
  audit(req, 'auth.login', 'user', result.user._id);
  ok(res, await session(res, result));
}));

router.post('/refresh', authLimiter, csrfGuard, asyncHandler(async (req, res) => {
  try {
    ok(res, await session(res, await svc.refresh(req.cookies[COOKIE], ctx(req))));
  } catch (err) {
    if (err.code !== 'REFRESH_RACE') res.clearCookie(COOKIE, cookieOpts());
    throw err;
  }
}));

router.post('/logout', csrfGuard, asyncHandler(async (req, res) => {
  await svc.logout(req.cookies[COOKIE]);
  res.clearCookie(COOKIE, cookieOpts());
  ok(res, { loggedOut: true });
}));

router.get('/me', authenticate, asyncHandler(async (req, res) => {
  ok(res, await publicUser(await User.findById(req.user.id)));
}));

router.patch('/preferences', authenticate, validate({ body: s.preferences }), asyncHandler(async (req, res) => {
  await User.updateOne({ _id: req.user.id }, { locale: req.body.locale });
  ok(res, { locale: req.body.locale });
}));

router.post('/change-password', authenticate, authLimiter, validate({ body: s.changePassword }), asyncHandler(async (req, res) => {
  if (req.body.currentPassword === req.body.newPassword) throw ApiError.badRequest('Choose a new password that is different from the current one');
  const result = await svc.changePassword(req.user.id, req.body.currentPassword, req.body.newPassword, ctx(req));
  audit(req, 'auth.password_changed', 'user', req.user.id);
  ok(res, await session(res, result));
}));

router.get('/sessions', authenticate, asyncHandler(async (req, res) => ok(res, await svc.listSessions(req.user.id, req.cookies[COOKIE]))));

router.delete('/sessions/:id', authenticate, asyncHandler(async (req, res) => {
  assertObjectId(req.params.id);
  await svc.revokeSession(req.user.id, req.params.id);
  audit(req, 'auth.session_revoked', 'session', req.params.id);
  ok(res, { revoked: true });
}));

export default router;
