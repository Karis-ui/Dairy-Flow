import { Router } from 'express';
import { Transfer } from '../models/Transfer.js';
import { ProcessingBatch, ProductLot } from '../models/Processing.js';
import { Order } from '../models/Order.js';
import { PayCycle, Payment } from '../models/Payments.js';
import { Lot } from '../models/Lot.js';
import { Farmer } from '../models/Farmer.js';
import { can, facilityScope } from '../middleware/auth.js';
import { sensitiveLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler, ok, paginate, dateRange, round2, daysAgo } from '../utils/helpers.js';
import { ApiError } from '../utils/ApiError.js';
import { idParam, listQuery } from '../validators/common.js';
import * as s from '../validators/schemas.js';
import { createTransfer, receiveTransfer } from '../services/transfer.service.js';
import { startBatch, completeBatch, placeOrder, transition } from '../services/production.service.js';
import * as pay from '../services/payment.service.js';
import { audit } from '../services/audit.service.js';
import { initiateStkPayment, reconcileStkPayment } from '../services/stk-payment.service.js';

const router = Router();

const transferPop = [{ path: 'from', select: 'name code' }, { path: 'to', select: 'name code' }, { path: 'createdBy', select: 'name' }];


router.get('/transfers', can('transfers:read'), validate({ query: listQuery }), asyncHandler(async (req, res) => {
  const filter = { ...facilityScope(req, 'from', 'to'), ...dateRange(req.query.from, req.query.to, 'dispatchedAt') };
  if (req.query.status) filter.status = String(req.query.status);
  const { data, meta } = await paginate(Transfer, filter, { query: req.query, sort: { dispatchedAt: -1 }, populate: transferPop });
  ok(res, data, meta);
}));
router.post('/transfers', can('transfers:create'), validate({ body: s.transfers.create }), asyncHandler(async (req, res) => {
  const t = await createTransfer(req.body, req.user);
  audit(req, 'transfer.create', 'transfer', t._id, { code: t.code, volumeL: t.totalVolumeL });
  ok(res, t, undefined, 201);
}));
router.post('/transfers/:id/receive', can('transfers:receive'), validate({ params: idParam, body: s.transfers.receive }), asyncHandler(async (req, res) => {
  const t = await receiveTransfer(req.params.id, req.body, req.user);
  audit(req, 'transfer.receive', 'transfer', t._id, { code: t.code, varianceL: t.varianceL });
  ok(res, t);
}));
router.get('/transfers/:id', can('transfers:read'), validate({ params: idParam }), asyncHandler(async (req, res) => {
  const t = await Transfer.findOne({ _id: req.params.id, ...facilityScope(req, 'from', 'to') }).populate(transferPop).populate('items.lot', 'code').lean();
  if (!t) throw ApiError.notFound('Transfer not found');
  ok(res, t);
}));

router.get('/processing', can('processing:read'), validate({ query: listQuery }), asyncHandler(async (req, res) => {
  const filter = { ...facilityScope(req) };
  if (req.query.status) filter.status = String(req.query.status);
  const { data, meta } = await paginate(ProcessingBatch, filter, { query: req.query, sort: { startedAt: -1 }, populate: [{ path: 'facility', select: 'name code' }, { path: 'outputs.productLot', select: 'code expiryDate' }] });
  ok(res, data, meta);
}));
router.post('/processing', can('processing:write'), validate({ body: s.processing.start }), asyncHandler(async (req, res) => {
  const b = await startBatch(req.body, req.user);
  audit(req, 'batch.start', 'batch', b._id, { code: b.code, product: b.product });
  ok(res, b, undefined, 201);
}));
router.post('/processing/:id/complete', can('processing:write'), validate({ params: idParam, body: s.processing.complete }), asyncHandler(async (req, res) => {
  const r = await completeBatch(req.params.id, req.body, req.user);
  audit(req, 'batch.complete', 'batch', r.batch._id, { code: r.batch.code, yieldPct: r.batch.yieldPct });
  ok(res, r);
}));
router.get('/product-lots', can('products:read'), validate({ query: listQuery }), asyncHandler(async (req, res) => {
  if (req.user.role === 'retailer') throw ApiError.forbidden();
  const filter = { ...facilityScope(req) };
  if (req.query.status) filter.status = String(req.query.status);
  const { data, meta } = await paginate(ProductLot, filter, { query: req.query, sort: { producedAt: -1 }, populate: { path: 'facility', select: 'name code' } });
  ok(res, data, meta);
}));


router.get('/catalog', can('products:read'), asyncHandler(async (_req, res) => {
  const rows = await ProductLot.aggregate([
    { $match: { status: 'available', remaining: { $gt: 0 }, expiryDate: { $gt: new Date() } } },
    { $group: { _id: { processor: '$facility', product: '$product', unit: '$unit' }, available: { $sum: '$remaining' }, nearestExpiry: { $min: '$expiryDate' } } },
    { $lookup: { from: 'facilities', localField: '_id.processor', foreignField: '_id', as: 'f' } },
    { $project: { _id: 0, processor: { _id: '$_id.processor', name: { $arrayElemAt: ['$f.name', 0] } }, product: '$_id.product', unit: '$_id.unit', available: 1, nearestExpiry: 1 } },
  ]);
  ok(res, rows);
}));


const orderScope = (req) => (req.user.role === 'retailer' ? { retailer: req.user.facility } : req.user.role === 'processor' ? { processor: req.user.facility } : {});
const orderPop = [{ path: 'retailer', select: 'name code' }, { path: 'processor', select: 'name code' }, { path: 'allocations.productLot', select: 'code expiryDate' }];

router.get('/orders', can('orders:read'), validate({ query: listQuery }), asyncHandler(async (req, res) => {
  const filter = { ...orderScope(req) };
  if (req.query.status) filter.status = String(req.query.status);
  const { data, meta } = await paginate(Order, filter, { query: req.query, sort: { createdAt: -1 }, populate: orderPop });
  ok(res, data, meta);
}));
router.post('/orders', can('orders:create'), validate({ body: s.orders.create }), asyncHandler(async (req, res) => {
  const o = await placeOrder(req.body, req.user);
  audit(req, 'order.place', 'order', o._id, { code: o.code });
  ok(res, o, undefined, 201);
}));
const ORDER_ACTIONS = { accept: ['accepted', 'orders:fulfil'], dispatch: ['dispatched', 'orders:fulfil'], deliver: ['delivered', 'orders:receive'], cancel: ['cancelled', 'orders:read'] };
for (const [action, [to, perm]] of Object.entries(ORDER_ACTIONS)) {
  router.post(`/orders/:id/${action}`, can(perm), validate({ params: idParam }), asyncHandler(async (req, res) => {
    const o = await transition(req.params.id, to, req.user);
    audit(req, `order.${action}`, 'order', o._id, { code: o.code });
    ok(res, o);
  }));
}
router.post('/orders/:id/pay-stk', can('orders:create'), validate({ params: idParam }), asyncHandler(async (req, res) => {
  const result = await initiateStkPayment(req.user, req.params.id);
  ok(res, result, undefined, 201);
}));
router.post('/orders/:id/reconcile-stk', can('orders:create'), validate({ params: idParam }), asyncHandler(async (req, res) => {
  const result = await reconcileStkPayment(req.params.id);
  ok(res, result);
}));

router.get('/payments/cycles', can('payments:read'), validate({ query: listQuery }), asyncHandler(async (req, res) => {
  const filter = req.query.status ? { status: String(req.query.status) } : {};
  const { data, meta } = await paginate(PayCycle, filter, { query: req.query, sort: { periodEnd: -1 }, populate: [{ path: 'createdBy', select: 'name' }, { path: 'approvedBy', select: 'name' }] });
  ok(res, data, meta);
}));
router.post('/payments/cycles', can('payments:create'), sensitiveLimiter, validate({ body: s.payments.cycle }), asyncHandler(async (req, res) => {
  const c = await pay.generateCycle(req.body, req.user);
  audit(req, 'payment.cycle.create', 'cycle', c._id, { code: c.code, netMinor: c.totals.netMinor });
  ok(res, c, undefined, 201);
}));
router.get('/payments/cycles/:id', can('payments:read'), validate({ params: idParam }), asyncHandler(async (req, res) => {
  const cycle = await PayCycle.findById(req.params.id).populate('createdBy approvedBy paidBy', 'name').lean();
  if (!cycle) throw ApiError.notFound('Pay cycle not found');
  const lines = await Payment.find({ cycle: cycle._id }).populate('farmer', 'name memberNo phone payment').sort({ netMinor: -1 }).lean();
  ok(res, { ...cycle, lines });
}));
for (const [action, [perm, fn]] of Object.entries({
  submit: ['payments:submit', (id, u) => pay.submitCycle(id, u)],
  approve: ['payments:approve', (id, u) => pay.approveCycle(id, u)],
  cancel: ['payments:create', (id) => pay.cancelCycle(id)],
  pay: ['payments:pay', (id, u) => pay.payCycle(id, u)],
})) {
  router.post(`/payments/cycles/:id/${action}`, can(perm), sensitiveLimiter, validate({ params: idParam }), asyncHandler(async (req, res) => {
    const result = await fn(req.params.id, req.user);
    audit(req, `payment.cycle.${action}`, 'cycle', req.params.id);
    ok(res, result);
  }));
}
router.get('/payments', can('payments:read'), validate({ query: listQuery }), asyncHandler(async (req, res) => {
  const filter = {};
  for (const k of ['farmer', 'cycle', 'status']) if (req.query[k]) filter[k] = String(req.query[k]);
  const { data, meta } = await paginate(Payment, filter, { query: req.query, sort: { createdAt: -1 }, populate: [{ path: 'farmer', select: 'name memberNo' }, { path: 'cycle', select: 'code' }] });
  ok(res, data, meta);
}));


router.use('/me', can('self:read'), (req, _res, next) => (req.user.farmer ? next() : next(ApiError.notFound('No farmer profile is linked to this account'))));
router.get('/me/summary', asyncHandler(async (req, res) => {
  const farmer = await Farmer.findById(req.user.farmer).select('-advanceBalanceMinor').populate('collectionPoint', 'name code').lean();
  const [month, recent, owed, paid] = await Promise.all([
    Lot.aggregate([{ $match: { farmer: farmer._id, collectedAt: { $gte: daysAgo(30) } } }, { $group: { _id: null, volumeL: { $sum: '$volumeL' }, lots: { $sum: 1 }, rejected: { $sum: { $cond: [{ $eq: ['$status', 'rejected'] }, 1, 0] } }, fatW: { $sum: { $multiply: [{ $ifNull: ['$fatPct', 0] }, '$volumeL'] } } } }]),
    Lot.find({ farmer: farmer._id }).sort({ collectedAt: -1 }).limit(14).select('code volumeL status fatPct collectedAt session amountMinor paymentStatus').lean(),
    Lot.aggregate([{ $match: { farmer: farmer._id, status: { $in: ['accepted', 'conditional'] }, paymentStatus: { $ne: 'paid' } } }, { $group: { _id: null, minor: { $sum: '$amountMinor' } } }]),
    Payment.find({ farmer: farmer._id, status: 'paid' }).sort({ paidAt: -1 }).limit(6).populate('cycle', 'code').lean(),
  ]);
  const m = month[0] || { volumeL: 0, lots: 0, rejected: 0, fatW: 0 };
  ok(res, { farmer, last30d: { volumeL: round2(m.volumeL), lots: m.lots, rejected: m.rejected, avgFatPct: m.volumeL ? round2(m.fatW / m.volumeL) : null }, recent, owedMinor: owed[0]?.minor || 0, payments: paid });
}));
router.get('/me/collections', validate({ query: listQuery }), asyncHandler(async (req, res) => {
  const { data, meta } = await paginate(Lot, { farmer: req.user.farmer, ...dateRange(req.query.from, req.query.to) }, { query: req.query, sort: { collectedAt: -1 }, select: 'code volumeL status fatPct snfPct collectedAt session amountMinor paymentStatus' });
  ok(res, data, meta);
}));
router.get('/me/payments', validate({ query: listQuery }), asyncHandler(async (req, res) => {
  const { data, meta } = await paginate(Payment, { farmer: req.user.farmer }, { query: req.query, sort: { createdAt: -1 }, populate: { path: 'cycle', select: 'code periodStart periodEnd' }, select: '-lots' });
  ok(res, data, meta);
}));

export default router;
