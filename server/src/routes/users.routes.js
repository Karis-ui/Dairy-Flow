import { Router } from 'express';
import { randomInt } from 'node:crypto';
import { User } from '../models/User.js';
import { Facility } from '../models/Facility.js';
import { Farmer } from '../models/Farmer.js';
import { ROLE_FACILITY_TYPE, ROLES } from '../config/constants.js';
import { can } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler, ok, paginate, escapeRegex } from '../utils/helpers.js';
import { ApiError } from '../utils/ApiError.js';
import { idParam, listQuery } from '../validators/common.js';
import { users as s } from '../validators/schemas.js';
import { hashPassword, revokeAllSessions } from '../services/auth.service.js';
import { audit } from '../services/audit.service.js';
import { createInvitations, listRegistrationRequests, reviewRegistration } from '../services/onboarding.service.js';

const router = Router();
router.use(can('users:manage'));

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
const tempPassword = () => Array.from({ length: 12 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('') + 'Aa7';
const SYSTEM_ROLES = [ROLES.ADMIN, ROLES.FINANCE, ROLES.INSPECTOR, ROLES.FACILITY_MANAGER];

async function checkLinks({ role, facility, farmer, phone }) {
  const need = ROLE_FACILITY_TYPE[role];
  if (need) {
    if (!facility || !(await Facility.exists({ _id: facility, type: need, status: 'active' }))) throw ApiError.badRequest(`An active ${need.replace('_', ' ')} is required for this role`);
  }
  if (role === ROLES.FACILITY_MANAGER) {
    if (!facility || !(await Facility.exists({ _id: facility, status: 'active' }))) throw ApiError.badRequest('An active facility is required for a facility manager');
    if (!phone) throw ApiError.badRequest('A mobile phone is required for a facility manager');
  }
  if (role === ROLES.FARMER && (!farmer || !(await Farmer.exists({ _id: farmer, status: 'active' })))) throw ApiError.badRequest('An active farmer record is required for this role');
}

router.get('/', validate({ query: listQuery }), asyncHandler(async (req, res) => {
  const { q, role, status } = req.query;
  const filter = {};
  if (req.user.role === ROLES.FACILITY_MANAGER) {
    filter.facility = req.user.facility;
    filter.role = { $nin: SYSTEM_ROLES };
  }
  if (role) {
    if (req.user.role === ROLES.FACILITY_MANAGER && SYSTEM_ROLES.includes(String(role))) filter._id = null;
    else filter.role = String(role);
  }
  if (status) filter.status = String(status);
  if (q) { const rx = new RegExp(escapeRegex(q), 'i'); filter.$or = [{ name: rx }, { email: rx }]; }
  const { data, meta } = await paginate(User, filter, { query: req.query, sort: { name: 1 }, populate: { path: 'facility', select: 'name code' }, select: '-passwordHash -failedLogins' });
  ok(res, data, meta);
}));

router.post('/', validate({ body: s.create }), asyncHandler(async (req, res) => {
  if (req.user.role !== ROLES.ADMIN) throw ApiError.forbidden('Only a system administrator can create accounts directly');
  await checkLinks(req.body);
  const password = tempPassword();
  const user = await User.create({ ...req.body, passwordHash: await hashPassword(password), mustChangePassword: true });
  audit(req, 'user.create', 'user', user._id, { role: user.role });
  ok(res, { user, temporaryPassword: password }, undefined, 201); // shown once, never stored in clear text
}));

router.get('/registrations', asyncHandler(async (req, res) => {
  const filter = req.user.role === ROLES.FACILITY_MANAGER ? { facility: req.user.facility } : {};
  ok(res, await listRegistrationRequests(filter));
}));

router.post('/registrations/:id/approve', validate({ params: idParam }), asyncHandler(async (req, res) => {
  const facilityId = req.user.role === ROLES.FACILITY_MANAGER ? req.user.facility : null;
  const result = await reviewRegistration(req.params.id, req.user.id, 'approve', facilityId);
  audit(req, 'registration.approve', 'user', result.user._id, { role: result.user.role });
  ok(res, { user: result.user, notificationSent: result.notificationSent }, undefined, 201);
}));

router.post('/registrations/:id/reject', validate({ params: idParam }), asyncHandler(async (req, res) => {
  const facilityId = req.user.role === ROLES.FACILITY_MANAGER ? req.user.facility : null;
  const result = await reviewRegistration(req.params.id, req.user.id, 'reject', facilityId);
  audit(req, 'registration.reject', 'registration', req.params.id, { notificationSent: result.notificationSent });
  ok(res, { rejected: true, notificationSent: result.notificationSent });
}));

router.post('/invitations', validate({ body: s.invitations }), asyncHandler(async (req, res) => {
  const results = await createInvitations({ actor: req.user, ...req.body });
  audit(req, 'user.invite', 'facility', req.user.facility || req.body.facility, { role: req.body.role, count: results.filter((item) => item.status === 'sent').length });
  ok(res, results, undefined, 201);
}));

router.patch('/:id', validate({ params: idParam, body: s.update }), asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound('User not found');
  if (req.user.role === ROLES.FACILITY_MANAGER) {
    if (String(user.facility) !== String(req.user.facility)) throw ApiError.notFound('User not found');
    if (SYSTEM_ROLES.includes(user.role) || SYSTEM_ROLES.includes(req.body.role)) {
      throw ApiError.forbidden('Facility managers cannot change administrator accounts');
    }
    if (req.body.facility && String(req.body.facility) !== String(req.user.facility)) throw ApiError.forbidden('You cannot move users to another facility');
    if (req.body.role && ROLE_FACILITY_TYPE[req.body.role] !== (await Facility.findById(req.user.facility).select('type').lean())?.type) {
      throw ApiError.forbidden('You can only assign roles for your own facility type');
    }
  }
  if (req.params.id === req.user.id && (req.body.status === 'disabled' || (req.body.role && req.body.role !== user.role))) {
    throw ApiError.badRequest('You cannot disable or change the role of your own account');
  }
  const next = { role: req.body.role ?? user.role, facility: req.body.facility === undefined ? user.facility : req.body.facility, farmer: user.farmer };
  await checkLinks(next);
  Object.assign(user, req.body, { facility: next.facility || undefined });
  await user.save();
  if (req.body.status === 'disabled' || req.body.role) await revokeAllSessions(user._id);
  audit(req, 'user.update', 'user', user._id, req.body);
  ok(res, user);
}));

router.post('/:id/reset-password', validate({ params: idParam }), asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound('User not found');
  if (req.user.role === ROLES.FACILITY_MANAGER
    && (String(user.facility) !== String(req.user.facility) || SYSTEM_ROLES.includes(user.role))) {
    throw ApiError.notFound('User not found');
  }
  const password = tempPassword();
  user.passwordHash = await hashPassword(password);
  user.mustChangePassword = true;
  user.failedLogins = 0; user.lockUntil = undefined;
  await user.save();
  await revokeAllSessions(user._id);
  audit(req, 'user.reset_password', 'user', user._id);
  ok(res, { temporaryPassword: password });
}));

export default router;
