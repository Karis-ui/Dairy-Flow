import { Router } from 'express';
import { Farmer } from '../models/Farmer.js';
import { Facility } from '../models/Facility.js';
import { Lot } from '../models/Lot.js';
import { LotStock } from '../models/LotStock.js';
import { QualityTest } from '../models/QualityTest.js';
import { Tank } from '../models/Tank.js';
import { TankReading } from '../models/TankReading.js';
import { Alert, AuditLog } from '../models/Trace.js';
import { ProductLot } from '../models/Processing.js';
import { Settings, getSettings, clearSettingsCache } from '../models/Settings.js';
import { codes } from '../models/Counter.js';
import { can, facilityScope } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler, ok, paginate, escapeRegex, dateRange, daysAgo, round2 } from '../utils/helpers.js';
import { ApiError } from '../utils/ApiError.js';
import { idParam, listQuery } from '../validators/common.js';
import * as s from '../validators/schemas.js';
import { createCollection, applyQualityTest } from '../services/collection.service.js';
import { recordReading } from '../services/coldchain.service.js';
import { tankBoard, summary } from '../services/dashboard.service.js';
import { tankLoads } from '../services/stock.service.js';
import { getJourney, verifySubject, redactJourney } from '../services/trace.service.js';
import { audit } from '../services/audit.service.js';

const router = Router();
const rx = (q) => new RegExp(escapeRegex(q), 'i');

/* ---------------- dashboard & settings ---------------- */
router.get('/dashboard/summary', can('dashboard:read'), asyncHandler(async (req, res) => ok(res, await summary(req.user))));

router.get('/settings', can('dashboard:read'), asyncHandler(async (req, res) => {
  const { pricing, quality, coldChain, currency } = await getSettings();
  const seesPricing = ['admin', 'finance'].includes(req.user.role);
  ok(res, { currency, quality, coldChain, ...(seesPricing ? { pricing } : {}) });
}));
router.put('/settings', can('settings:write'), validate({ body: s.settings }), asyncHandler(async (req, res) => {
  const doc = await Settings.findOneAndUpdate({ key: 'default' }, { ...req.body, updatedBy: req.user.id }, { new: true, upsert: true, setDefaultsOnInsert: true }).lean();
  clearSettingsCache();
  audit(req, 'settings.update', 'settings', doc._id, req.body);
  ok(res, doc);
}));

/* ---------------- facilities ---------------- */
router.get('/facilities', can('facilities:read'), validate({ query: listQuery }), asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.type) filter.type = String(req.query.type);
  if (req.query.q) filter.$or = [{ name: rx(req.query.q) }, { code: rx(req.query.q) }];
  const { data, meta } = await paginate(Facility, filter, { query: { limit: 100, ...req.query }, sort: { type: 1, name: 1 } });
  ok(res, data, meta);
}));
router.post('/facilities', can('facilities:create'), validate({ body: s.facilities.create }), asyncHandler(async (req, res) => {
  const f = await Facility.create(req.body);
  audit(req, 'facility.create', 'facility', f._id);
  ok(res, f, undefined, 201);
}));
router.patch('/facilities/:id', can('facilities:update'), validate({ params: idParam, body: s.facilities.update }), asyncHandler(async (req, res) => {
  const f = await Facility.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!f) throw ApiError.notFound('Facility not found');
  audit(req, 'facility.update', 'facility', f._id, req.body);
  ok(res, f);
}));

/* ---------------- farmers ---------------- */
const farmerScope = (req) => (req.user.role === 'collection_clerk' ? { $or: [{ collectionPoint: req.user.facility }, { collectionPoint: null }, { collectionPoint: { $exists: false } }] } : {});

router.get('/farmers', can('farmers:read'), validate({ query: listQuery }), asyncHandler(async (req, res) => {
  const filter = { ...farmerScope(req) };
  if (req.query.status) filter.status = String(req.query.status);
  if (req.query.collectionPoint) filter.collectionPoint = String(req.query.collectionPoint);
  if (req.query.q) { const r = rx(req.query.q); filter.$and = [{ $or: [{ name: r }, { memberNo: r }, { phone: r }] }]; }
  const { data, meta } = await paginate(Farmer, filter, { query: req.query, sort: { name: 1 }, populate: { path: 'collectionPoint', select: 'name code' } });
  ok(res, data, meta);
}));
router.post('/farmers', can('farmers:create'), validate({ body: s.farmers.create }), asyncHandler(async (req, res) => {
  const body = { ...req.body };
  if (req.user.role === 'collection_clerk') body.collectionPoint = req.user.facility;
  if (!body.collectionPoint || !(await Facility.exists({
    _id: body.collectionPoint,
    type: 'collection_point',
    status: 'active',
  }))) {
    throw ApiError.badRequest('An active collection point is required to register a farmer');
  }
  const f = await Farmer.create({ ...body, memberNo: await codes.farmer() });
  audit(req, 'farmer.create', 'farmer', f._id);
  ok(res, f, undefined, 201);
}));
router.get('/farmers/:id', can('farmers:read'), validate({ params: idParam }), asyncHandler(async (req, res) => {
  const f = await Farmer.findOne({ _id: req.params.id, ...farmerScope(req) }).populate('collectionPoint', 'name code').lean();
  if (!f) throw ApiError.notFound('Farmer not found');
  const [stats, recent] = await Promise.all([
    Lot.aggregate([
      { $match: { farmer: f._id, collectedAt: { $gte: daysAgo(30) } } },
      { $group: { _id: null, volumeL: { $sum: '$volumeL' }, lots: { $sum: 1 }, rejected: { $sum: { $cond: [{ $eq: ['$status', 'rejected'] }, 1, 0] } }, fatW: { $sum: { $multiply: [{ $ifNull: ['$fatPct', 0] }, '$volumeL'] } }, earnedMinor: { $sum: '$amountMinor' } } },
    ]),
    Lot.find({ farmer: f._id }).sort({ collectedAt: -1 }).limit(10).populate('facility', 'name code').lean(),
  ]);
  const st = stats[0] || { volumeL: 0, lots: 0, rejected: 0, fatW: 0, earnedMinor: 0 };
  ok(res, { ...f, last30d: { volumeL: round2(st.volumeL), lots: st.lots, rejected: st.rejected, avgFatPct: st.volumeL ? round2(st.fatW / st.volumeL) : null, earnedMinor: st.earnedMinor }, recent });
}));
router.patch('/farmers/:id', can('farmers:update'), validate({ params: idParam, body: s.farmers.update }), asyncHandler(async (req, res) => {
  const f = await Farmer.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!f) throw ApiError.notFound('Farmer not found');
  audit(req, 'farmer.update', 'farmer', f._id, Object.keys(req.body));
  ok(res, f);
}));

/* ---------------- collections ---------------- */
router.get('/collections', can('collections:read'), validate({ query: listQuery }), asyncHandler(async (req, res) => {
  const { status, farmer, facility, q, from, to, paymentStatus } = req.query;
  const filter = { ...facilityScope(req), ...dateRange(from, to) };
  if (status) filter.status = String(status);
  if (paymentStatus) filter.paymentStatus = String(paymentStatus);
  if (farmer) filter.farmer = String(farmer);
  if (facility && ['admin', 'finance', 'inspector'].includes(req.user.role)) filter.facility = String(facility);
  if (q) filter.code = new RegExp(`^${escapeRegex(q.toUpperCase())}`);
  const { data, meta } = await paginate(Lot, filter, { query: req.query, sort: { collectedAt: -1 }, populate: [{ path: 'farmer', select: 'name memberNo' }, { path: 'facility', select: 'name code' }] });
  ok(res, data, meta);
}));
router.post('/collections', can('collections:create'), validate({ body: s.collection }), asyncHandler(async (req, res) => {
  const result = await createCollection(req.body, req.user);
  if (!result.duplicate) audit(req, 'collection.create', 'lot', result.lot._id, { code: result.lot.code, volumeL: result.lot.volumeL });
  ok(res, result, undefined, result.duplicate ? 200 : 201);
}));
/** Offline sync: process each queued item independently so one bad record never blocks the rest. */
router.post('/collections/sync', can('collections:create'), validate({ body: s.collectionSync }), asyncHandler(async (req, res) => {
  const results = [];
  for (const item of req.body.items) {
    try {
      const r = await createCollection(item, req.user);
      results.push({ clientRef: item.clientRef, ok: true, code: r.lot.code, duplicate: r.duplicate });
    } catch (err) {
      results.push({ clientRef: item.clientRef, ok: false, retryable: !(err instanceof ApiError) || err.status >= 500, error: err.message });
    }
  }
  audit(req, 'collection.sync', 'lot', undefined, { total: results.length, failed: results.filter((r) => !r.ok).length });
  ok(res, results);
}));
router.get('/collections/:id', can('collections:read'), validate({ params: idParam }), asyncHandler(async (req, res) => {
  const lot = await Lot.findOne({ _id: req.params.id, ...facilityScope(req) }).populate('farmer', 'name memberNo').populate('facility', 'name code').lean();
  if (!lot) throw ApiError.notFound('Collection not found');
  ok(res, { ...lot, tests: await QualityTest.find({ lot: lot._id }).sort({ testedAt: -1 }).lean() });
}));

/* ---------------- quality ---------------- */
router.get('/quality', can('quality:read'), validate({ query: listQuery }), asyncHandler(async (req, res) => {
  const { result, stage, lot, from, to } = req.query;
  const filter = { ...facilityScope(req), ...dateRange(from, to, 'testedAt') };
  if (result) filter.result = String(result);
  if (stage) filter.stage = String(stage);
  if (lot) filter.lot = String(lot);
  const { data, meta } = await paginate(QualityTest, filter, { query: req.query, sort: { testedAt: -1 }, populate: [{ path: 'lot', select: 'code volumeL' }, { path: 'tester', select: 'name' }, { path: 'facility', select: 'name code' }] });
  ok(res, data, meta);
}));
router.post('/quality', can('quality:create'), validate({ body: s.quality.create }), asyncHandler(async (req, res) => {
  const lot = await Lot.findById(req.body.lot);
  if (!lot) throw ApiError.notFound('Lot not found');
  const { role, facility } = req.user;
  const isGlobal = ['admin', 'inspector'].includes(role);
  if (!isGlobal) {
    const here = req.body.stage === 'intake' ? String(lot.facility) === facility : await LotStock.exists({ lot: lot._id, facility, volumeL: { $gt: 0 } });
    if (!here) throw ApiError.forbidden('That lot is not at your facility');
  }
  const test = await applyQualityTest(lot, req.body.measurements, req.user, req.body.stage, isGlobal ? undefined : facility);
  audit(req, 'quality.create', 'lot', lot._id, { code: lot.code, result: test.result });
  ok(res, test, undefined, 201);
}));

/* ---------------- cold storage ---------------- */
router.get('/tanks', can('tanks:read'), asyncHandler(async (req, res) => ok(res, await tankBoard(facilityScope(req)))));
router.post('/tanks', can('tanks:write'), validate({ body: s.tanks.create }), asyncHandler(async (req, res) => {
  if (req.user.role !== 'admin' && req.user.facility !== req.body.facility) throw ApiError.forbidden();
  const f = await Facility.findOne({ _id: req.body.facility, type: { $in: ['chilling_center', 'processor'] } }).lean();
  if (!f) throw ApiError.badRequest('Tanks belong to a chilling center or processor');
  const tank = await Tank.create(req.body);
  audit(req, 'tank.create', 'tank', tank._id);
  ok(res, tank, undefined, 201);
}));
router.get('/tanks/:id', can('tanks:read'), validate({ params: idParam }), asyncHandler(async (req, res) => {
  const tank = await Tank.findOne({ _id: req.params.id, ...facilityScope(req) }).populate('facility', 'name code').lean();
  if (!tank) throw ApiError.notFound('Tank not found');
  const [readings, contents, loads] = await Promise.all([
    TankReading.find({ tank: tank._id, at: { $gte: daysAgo(2) } }).sort({ at: 1 }).select('tempC at source').lean(),
    LotStock.find({ tank: tank._id, volumeL: { $gt: 0.0001 } }).populate({ path: 'lot', select: 'code fatPct collectedAt', populate: { path: 'farmer', select: 'name' } }).lean(),
    tankLoads([tank._id]),
  ]);
  ok(res, { ...tank, loadL: round2(loads.get(String(tank._id))?.volumeL || 0), readings, contents });
}));
router.post('/tanks/:id/readings', can('tanks:write'), validate({ params: idParam, body: s.tanks.reading }), asyncHandler(async (req, res) => {
  const tank = await Tank.findOne({ _id: req.params.id, ...facilityScope(req) }).lean();
  if (!tank) throw ApiError.notFound('Tank not found');
  const at = req.body.at || new Date();
  if (at > new Date(Date.now() + 5 * 60_000)) throw ApiError.badRequest('A reading cannot be in the future');
  const out = await recordReading(tank, { tempC: req.body.tempC, at }, req.user.id);
  ok(res, out, undefined, 201);
}));

/* ---------------- stock picker ---------------- */
router.get('/stock', can('stock:read'), asyncHandler(async (req, res) => {
  const facility = ['admin', 'inspector'].includes(req.user.role) ? req.query.facility : req.user.facility;
  if (!facility) throw ApiError.badRequest('Choose a facility');
  const rows = await LotStock.find({ facility: String(facility), volumeL: { $gt: 0.0001 } })
    .populate({ path: 'lot', select: 'code status fatPct collectedAt' }).populate('tank', 'name').sort({ updatedAt: 1 }).lean();
  ok(res, rows.filter((r) => r.lot && ['accepted', 'conditional'].includes(r.lot.status)));
}));

/* ---------------- alerts ---------------- */
router.get('/alerts', can('alerts:read'), validate({ query: listQuery }), asyncHandler(async (req, res) => {
  const filter = { ...facilityScope(req) };
  if (req.query.status) filter.status = String(req.query.status);
  if (req.query.severity) filter.severity = String(req.query.severity);
  const { data, meta } = await paginate(Alert, filter, { query: req.query, sort: { lastSeenAt: -1 }, populate: [{ path: 'tank', select: 'name' }, { path: 'facility', select: 'name code' }] });
  ok(res, data, meta);
}));
router.post('/alerts/:id/ack', can('alerts:ack'), validate({ params: idParam }), asyncHandler(async (req, res) => {
  const a = await Alert.findOneAndUpdate({ _id: req.params.id, status: 'open', ...facilityScope(req) }, { status: 'acknowledged', ackedBy: req.user.id, ackedAt: new Date() }, { new: true });
  if (!a) throw ApiError.conflict('That alert is already handled or not available to you');
  audit(req, 'alert.ack', 'alert', a._id);
  ok(res, a);
}));

/* ---------------- trace ---------------- */
router.get('/trace/search', can('trace:read'), asyncHandler(async (req, res) => {
  const q = String(req.query.q || '').trim().toUpperCase().slice(0, 30);
  if (q.length < 3) return ok(res, []);
  const r = new RegExp(`^${escapeRegex(q)}`);
  const [lots, products] = await Promise.all([
    Lot.find({ code: r }).sort({ collectedAt: -1 }).limit(6).select('code volumeL status').lean(),
    ProductLot.find({ code: r }).limit(4).select('code product').lean(),
  ]);
  ok(res, [...lots.map((l) => ({ code: l.code, kind: 'lot', hint: `${l.volumeL} L, ${l.status.replace('_', ' ')}` })), ...products.map((p) => ({ code: p.code, kind: 'product', hint: p.product.replace('_', ' ') }))]);
}));
router.get('/trace/:code', can('trace:read'), asyncHandler(async (req, res) => {
  const code = String(req.params.code).toUpperCase();
  if (!/^(LOT|PL)-\d{6}-\d{3,5}$/.test(code)) throw ApiError.badRequest('Codes look like LOT-261215-0001 or PL-261215-001');
  ok(res, redactJourney(await getJourney(code), req.user.role));
}));
router.get('/trace/:code/verify', can('trace:read'), asyncHandler(async (req, res) => ok(res, await verifySubject(String(req.params.code).toUpperCase()))));

/* ---------------- audit ---------------- */
router.get('/audit', can('audit:read'), validate({ query: listQuery }), asyncHandler(async (req, res) => {
  const filter = { ...dateRange(req.query.from, req.query.to, 'at') };
  if (req.query.action) filter.action = new RegExp(`^${escapeRegex(String(req.query.action))}`);
  if (req.query.q) filter.$or = [{ actorName: rx(req.query.q) }, { action: rx(req.query.q) }];
  const { data, meta } = await paginate(AuditLog, filter, { query: req.query, sort: { at: -1 } });
  ok(res, data, meta);
}));

export default router;
