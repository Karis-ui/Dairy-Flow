import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler, ok } from '../utils/helpers.js';
import { codes } from '../models/Counter.js';
import { Facility } from '../models/Facility.js';
import { Farmer } from '../models/Farmer.js';
import { User } from '../models/User.js';
import { audit } from '../services/audit.service.js';
import { summary } from '../services/dashboard.service.js';
import * as s from '../validators/schemas.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));

router.get('/dashboard', asyncHandler(async (_req, res) => {
  ok(res, await summary({ role: 'admin' }));
}));

router.get('/facilities', asyncHandler(async (_req, res) => {
  ok(res, await Facility.find().sort({ type: 1, name: 1 }).lean());
}));

router.post('/facilities', validate({ body: s.facilities.create }), asyncHandler(async (req, res) => {
  const facility = await Facility.create(req.body);
  audit(req, 'facility.create', 'facility', facility._id);
  ok(res, facility, undefined, 201);
}));

router.get('/farmers', asyncHandler(async (_req, res) => {
  ok(res, await Farmer.find().populate('collectionPoint', 'name code').sort({ name: 1 }).lean());
}));

router.post('/farmers', validate({ body: s.farmers.create }), asyncHandler(async (req, res) => {
  const farmer = await Farmer.create({ ...req.body, memberNo: await codes.farmer() });
  audit(req, 'farmer.create', 'farmer', farmer._id);
  ok(res, farmer, undefined, 201);
}));

router.get('/users', asyncHandler(async (_req, res) => {
  const users = await User.find()
    .select('name email phone role facility farmer status locale createdAt lastLoginAt')
    .populate('facility', 'name code')
    .sort({ createdAt: -1 })
    .lean();
  ok(res, users);
}));

export default router;
