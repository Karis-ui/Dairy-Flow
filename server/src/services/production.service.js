import { ProcessingBatch, ProductLot } from '../models/Processing.js';
import { Order } from '../models/Order.js';
import { Lot } from '../models/Lot.js';
import { Facility } from '../models/Facility.js';
import { codes } from '../models/Counter.js';
import { takeMany } from './stock.service.js';
import { recordEvent } from './trace.service.js';
import { ApiError } from '../utils/ApiError.js';
import { round2 } from '../utils/helpers.js';
import { priceOrder } from './order-pricing.service.js';

export async function startBatch(input, actor) {
  const { facility, inputs, product, process } = input;
  if (actor.role !== 'admin' && actor.facility !== String(facility)) throw ApiError.forbidden('You can only process at your own facility');
  const f = await Facility.findOne({ _id: facility, type: 'processor', status: 'active' }).lean();
  if (!f) throw ApiError.notFound('Processor not found');

  const rows = inputs.map((i) => ({ lot: i.lot, tank: i.tank || null, volumeL: i.volumeL }));
  if (!(await takeMany(rows, facility))) throw ApiError.conflict('Not enough stock for one of the lots. Refresh and try again.');

  const now = new Date();
  const batch = await ProcessingBatch.create({
    code: await codes.batch(now), facility, operator: actor.id, inputs: rows, product, process, startedAt: now,
    totalInputL: round2(rows.reduce((s, r) => s + r.volumeL, 0)),
  });
  const lots = await Lot.find({ _id: { $in: rows.map((r) => r.lot) } }).select('code').lean();
  const codeOf = new Map(lots.map((l) => [String(l._id), l.code]));
  await Promise.all(rows.map((r) => recordEvent({
    subjectType: 'lot', subjectCode: codeOf.get(String(r.lot)), type: 'processed', facility, actor: actor.id,
    data: { batch: batch.code, product, volumeL: r.volumeL },
  })));
  return batch;
}

export async function completeBatch(id, { outputs }, actor) {
  const batch = await ProcessingBatch.findById(id);
  if (!batch) throw ApiError.notFound('Batch not found');
  if (actor.role !== 'admin' && actor.facility !== String(batch.facility)) throw ApiError.forbidden();
  const claimed = await ProcessingBatch.findOneAndUpdate({ _id: id, status: 'in_progress' }, { status: 'completed', completedAt: new Date() }, { new: true });
  if (!claimed) throw ApiError.conflict('This batch is already completed');

  const now = new Date();
  const made = [];
  for (const o of outputs) {
    const code = await codes.productLot(now);
    const expiryDate = new Date(now.getTime() + o.shelfLifeDays * 86400_000);
    const pl = await ProductLot.create({
      code, batch: batch._id, facility: batch.facility, product: batch.product, quantity: o.quantity, remaining: o.quantity,
      unit: o.unit, producedAt: now, expiryDate,
    });
    made.push(pl);
    await recordEvent({
      subjectType: 'product', subjectCode: code, type: 'produced', facility: batch.facility, actor: actor.id,
      data: { batch: batch.code, product: batch.product, quantity: o.quantity, unit: o.unit, expiry: expiryDate.toISOString(), inputLitres: batch.totalInputL },
    });
  }

  const pl = await ProductLot.create({
    code,batch:batch._id,facility:batch.facility,product:batch.product,
    quantity:o.quantity,remaining:o.quantity,unit:o.unit,producedAt:now,expiryDate,
    priceMinor:o.priceMinor
  });
  const totalOut = outputs.reduce((s, o) => s + o.quantity, 0);
  claimed.outputs = made.map((m) => ({ productLot: m._id, quantity: m.quantity, unit: m.unit }));
  claimed.yieldPct = batch.totalInputL ? round2((totalOut / batch.totalInputL) * 100) : 0;
  await claimed.save();
  return { batch: claimed, productLots: made,pl:pl };
}

/* ---------- retailer orders ---------- */

export async function placeOrder({ processor, items, notes }, actor) {
  if (!actor.facility) throw ApiError.badRequest('Your account is not linked to a retail outlet');
  const p = await Facility.findOne({ _id: processor, type: 'processor', status: 'active' }).lean();
  if (!p) throw ApiError.notFound('Processor not found');

  const {totalMinor,lines} = await priceOrder({processor,items});
  return Order.create({ code: await codes.order(), retailer: actor.facility, processor, items:lines.map(({product,quantity,unit}) => ({product,quantity,unit})), totalMinor, notes, placedBy: actor.id });
}

export async function transition(id, to, actor) {
  const order = await Order.findById(id);
  if (!order) throw ApiError.notFound('Order not found');
  const isProcessor = actor.role === 'admin' || actor.facility === String(order.processor);
  const isRetailer = actor.role === 'admin' || actor.facility === String(order.retailer);

  const rules = {
    accepted: { from: ['placed'], ok: isProcessor },
    dispatched: { from: ['accepted'], ok: isProcessor },
    delivered: { from: ['dispatched'], ok: isRetailer },
    cancelled: { from: ['placed', 'accepted'], ok: isProcessor || isRetailer },
  }[to];
  if (!rules.ok) throw ApiError.forbidden();
  if (!rules.from.includes(order.status)) throw ApiError.conflict(`Order is ${order.status}; it cannot move to ${to}`);

  if (to === 'dispatched') {
    const allocations = [];
    const undo = () => Promise.all(allocations.map((a) => ProductLot.updateOne({ _id: a.productLot }, { $inc: { remaining: a.quantity }, status: 'available' })));
    for (const item of order.items) {
      let need = item.quantity;
      const lots = await ProductLot.find({ facility: order.processor, product: item.product, unit: item.unit, status: 'available', remaining: { $gt: 0 }, expiryDate: { $gt: new Date() } }).sort({ expiryDate: 1 }).lean();
      for (const pl of lots) {
        if (need <= 0) break;
        const take = Math.min(pl.remaining, need);
        const res = await ProductLot.updateOne({ _id: pl._id, remaining: { $gte: take } }, { $inc: { remaining: -take } });
        if (res.modifiedCount) { allocations.push({ productLot: pl._id, product: item.product, quantity: take }); need -= take; }
      }
      if (need > 1e-9) { await undo(); throw ApiError.conflict(`Not enough ${item.product.replace('_', ' ')} in stock`); }
    }
    await ProductLot.updateMany({ remaining: { $lte: 0 }, status: 'available' }, { status: 'depleted' });
    order.allocations = allocations;
    order.dispatchedAt = new Date();
    const pls = await ProductLot.find({ _id: { $in: allocations.map((a) => a.productLot) } }).select('code').lean();
    const codeOf = new Map(pls.map((x) => [String(x._id), x.code]));
    await Promise.all(allocations.map((a) => recordEvent({
      subjectType: 'product', subjectCode: codeOf.get(String(a.productLot)), type: 'dispatched', facility: order.processor, actor: actor.id,
      data: { order: order.code, quantity: a.quantity, to: String(order.retailer) },
    })));
  }
  if (to === 'accepted') order.acceptedAt = new Date();
  if (to === 'delivered') {
    order.deliveredAt = new Date();
    const pls = await ProductLot.find({ _id: { $in: order.allocations.map((a) => a.productLot) } }).select('code').lean();
    const codeOf = new Map(pls.map((x) => [String(x._id), x.code]));
    await Promise.all(order.allocations.map((a) => recordEvent({
      subjectType: 'product', subjectCode: codeOf.get(String(a.productLot)), type: 'delivered', facility: order.retailer, actor: actor.id,
      data: { order: order.code, quantity: a.quantity },
    })));
  }
  order.status = to;
  await order.save();
  return order;
}
