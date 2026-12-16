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

const router = Router();
router.use(can('users:*'));

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
const tempPassword = () => Array.from({ length: 12 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('') + 'Aa7';

async function checkLinks({ role, facility, farmer }) {
  const need = ROLE_FACILITY_TYPE[role];
  if (need) {
    if (!facility || !(await Facility.exists({ _id: facility, type: need }))) throw ApiError.badRequest(`A ${need.replace('_', ' ')} is required for this role`);
  }
  if (role === ROLES.FARMER && (!farmer || !(await Farmer.exists({ _id: farmer })))) throw ApiError.badRequest('A farmer record is required for this role');
}

router.get('/', validate({ query: listQuery }), asyncHandler(async (req, res) => {
  const { q, role, status } = req.query;
  const filter = {};
  if (role) filter.role = String(role);
  if (status) filter.status = String(status);
  if (q) { const rx = new RegExp(escapeRegex(q), 'i'); filter.$or = [{ name: rx }, { email: rx }]; }
  const { data, meta } = await paginate(User, filter, { query: req.query, sort: { name: 1 }, populate: { path: 'facility', select: 'name code' }, select: '-passwordHash -failedLogins' });
  ok(res, data, meta);
}));

router.post('/', validate({ body: s.create }), asyncHandler(async (req, res) => {
  await checkLinks(req.body);
  const password = tempPassword();
  const user = await User.create({ ...req.body, passwordHash: await hashPassword(password), mustChangePassword: true });
  audit(req, 'user.create', 'user', user._id, { role: user.role });
  ok(res, { user, temporaryPassword: password }, undefined, 201); // shown once, never stored in clear text
}));

router.patch('/:id', validate({ params: idParam, body: s.update }), asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound('User not found');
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
