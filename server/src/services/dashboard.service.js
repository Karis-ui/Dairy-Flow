import { Lot } from '../models/Lot.js';
import { LotStock } from '../models/LotStock.js';
import { Tank } from '../models/Tank.js';
import { TankReading } from '../models/TankReading.js';
import { Transfer } from '../models/Transfer.js';
import { Alert } from '../models/Trace.js';
import { PayCycle, Payment } from '../models/Payments.js';
import { ProcessingBatch, ProductLot } from '../models/Processing.js';
import { Order } from '../models/Order.js';
import { Farmer } from '../models/Farmer.js';
import { tankLoads } from './stock.service.js';
import { daysAgo, round2 } from '../utils/helpers.js';

const TZ = 'Africa/Nairobi';
const dayKey = (d) => new Date(d).toLocaleDateString('en-CA', { timeZone: TZ });
const cache = new Map();
const TTL = 20_000;

function downsample(rows, max = 48) {
  if (rows.length <= max) return rows;
  const step = rows.length / max;
  return Array.from({ length: max }, (_, i) => rows[Math.floor(i * step)]);
}

/** Tank list with fill level and the last 24h of temperature, using three queries total. */
export async function tankBoard(match = {}) {
  const tanks = await Tank.find(match).populate('facility', 'name code').sort({ facility: 1, name: 1 }).lean();
  if (!tanks.length) return [];
  const ids = tanks.map((t) => t._id);
  const [loads, readings] = await Promise.all([
    tankLoads(ids),
    TankReading.find({ tank: { $in: ids }, at: { $gte: daysAgo(1) } }).sort({ at: 1 }).select('tank tempC at').lean(),
  ]);
  const byTank = new Map();
  for (const r of readings) {
    const k = String(r.tank);
    if (!byTank.has(k)) byTank.set(k, []);
    byTank.get(k).push({ at: r.at, tempC: r.tempC });
  }
  return tanks.map((t) => ({
    ...t,
    loadL: round2(Math.max(0, loads.get(String(t._id))?.volumeL || 0)),
    lotCount: loads.get(String(t._id))?.lots || 0,
    series: downsample(byTank.get(String(t._id)) || []),
  }));
}

async function collectionsBlock(match) {
  const since = daysAgo(13); since.setUTCHours(0, 0, 0, 0);
  const m = { ...match, collectedAt: { $gte: since } };
  const [days, farmers, top] = await Promise.all([
    Lot.aggregate([
      { $match: m },
      { $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$collectedAt', timezone: TZ } },
        volumeL: { $sum: '$volumeL' },
        rejectedL: { $sum: { $cond: [{ $eq: ['$status', 'rejected'] }, '$volumeL', 0] } },
        lots: { $sum: 1 },
        morningL: { $sum: { $cond: [{ $eq: ['$session', 'morning'] }, '$volumeL', 0] } },
        fatWeighted: { $sum: { $multiply: [{ $ifNull: ['$fatPct', 0] }, '$volumeL'] } },
        fatVolume: { $sum: { $cond: [{ $ifNull: ['$fatPct', false] }, '$volumeL', 0] } },
      } },
    ]),
    Lot.aggregate([{ $match: m }, { $group: { _id: '$farmer' } }, { $count: 'n' }]),
    Lot.aggregate([
      { $match: { ...m, status: { $ne: 'rejected' } } },
      { $group: { _id: '$farmer', volumeL: { $sum: '$volumeL' } } },
      { $sort: { volumeL: -1 } }, { $limit: 5 },
    ]),
  ]);
  const map = new Map(days.map((d) => [d._id, d]));
  const trend = [];
  let totalL = 0, rejectedL = 0, morningL = 0, fatW = 0, fatV = 0;
  for (let i = 13; i >= 0; i--) {
    const key = dayKey(daysAgo(i));
    const d = map.get(key);
    trend.push({ date: key, volumeL: round2(d?.volumeL || 0), rejectedL: round2(d?.rejectedL || 0), lots: d?.lots || 0 });
    if (d) { totalL += d.volumeL; rejectedL += d.rejectedL; morningL += d.morningL; fatW += d.fatWeighted; fatV += d.fatVolume; }
  }
  const names = await Farmer.find({ _id: { $in: top.map((t) => t._id) } }).select('name memberNo').lean();
  const nameOf = new Map(names.map((n) => [String(n._id), n]));
  const today = trend[trend.length - 1];
  const yesterday = trend[trend.length - 2];
  return {
    todayL: today.volumeL, yesterdayL: yesterday.volumeL, totalL: round2(totalL),
    rejectionRatePct: totalL ? round2((rejectedL / totalL) * 100) : 0,
    avgFatPct: fatV ? round2(fatW / fatV) : null,
    morningSharePct: totalL ? Math.round((morningL / totalL) * 100) : 0,
    activeFarmers: farmers[0]?.n || 0, trend,
    topFarmers: top.map((t) => ({ farmer: nameOf.get(String(t._id)), volumeL: round2(t.volumeL) })),
  };
}

export async function summary(user) {
  const key = `${user.role}:${user.facility || ''}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.value;

  const { role, facility } = user;
  const global = ['admin', 'finance', 'inspector'].includes(role);
  const out = { role, generatedAt: new Date() };
  const jobs = [];

  if (['admin', 'finance', 'inspector', 'collection_clerk', 'chilling_manager'].includes(role)) {
    jobs.push(collectionsBlock(global ? {} : { facility }).then((v) => { out.collections = v; }));
  }
  if (['admin', 'inspector', 'chilling_manager', 'processor'].includes(role)) {
    const match = global ? {} : { facility };
    jobs.push(tankBoard(match).then((v) => { out.tanks = v; }));
  }
  if (['admin', 'inspector', 'collection_clerk', 'chilling_manager', 'processor', 'finance'].includes(role)) {
    const alertMatch = global ? { status: { $in: ['open', 'acknowledged'] } } : { status: { $in: ['open', 'acknowledged'] }, facility };
    jobs.push(Promise.all([Alert.countDocuments(alertMatch), Alert.find(alertMatch).sort({ lastSeenAt: -1 }).limit(5).lean()])
      .then(([count, recent]) => { out.alerts = { open: count, recent }; }));
  }
  if (['admin', 'collection_clerk', 'chilling_manager', 'processor', 'inspector'].includes(role)) {
    const tm = global ? {} : { $or: [{ from: facility }, { to: facility }] };
    jobs.push(Promise.all([
      Transfer.countDocuments({ ...tm, status: 'in_transit' }),
      Transfer.find(tm).sort({ dispatchedAt: -1 }).limit(5).populate('from to', 'name code').lean(),
    ]).then(([inTransit, recent]) => { out.transfers = { inTransit, recent }; }));
  }
  if (['admin', 'finance'].includes(role)) {
    const monthStart = new Date(); monthStart.setUTCDate(1); monthStart.setUTCHours(0, 0, 0, 0);
    jobs.push(Promise.all([
      Lot.aggregate([{ $match: { status: { $in: ['accepted', 'conditional'] }, paymentStatus: { $in: ['unpaid', 'in_cycle'] } } }, { $group: { _id: '$paymentStatus', minor: { $sum: '$amountMinor' } } }]),
      Payment.aggregate([{ $match: { status: 'paid', paidAt: { $gte: monthStart } } }, { $group: { _id: null, minor: { $sum: '$netMinor' } } }]),
      PayCycle.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
    ]).then(([owed, paid, cycles]) => {
      const o = Object.fromEntries(owed.map((x) => [x._id, x.minor]));
      out.payments = {
        accruedMinor: o.unpaid || 0, inCycleMinor: o.in_cycle || 0, paidThisMonthMinor: paid[0]?.minor || 0,
        cycles: Object.fromEntries(cycles.map((c) => [c._id, c.n])),
      };
    }));
  }
  if (['admin', 'processor'].includes(role)) {
    const fm = global ? {} : { facility };
    jobs.push(Promise.all([
      ProcessingBatch.countDocuments({ ...fm, status: 'in_progress' }),
      LotStock.aggregate([{ $match: { ...fm, volumeL: { $gt: 0 } } }, { $group: { _id: null, volumeL: { $sum: '$volumeL' } } }]),
      ProductLot.aggregate([{ $match: { ...fm, status: 'available' } }, { $group: { _id: { product: '$product', unit: '$unit' }, remaining: { $sum: '$remaining' } } }]),
    ]).then(([inProgress, raw, products]) => {
      out.processing = {
        inProgress, rawMilkL: round2(raw[0]?.volumeL || 0),
        productStock: products.map((p) => ({ product: p._id.product, unit: p._id.unit, remaining: round2(p.remaining) })),
      };
    }));
  }
  if (['admin', 'processor', 'retailer'].includes(role)) {
    const om = role === 'retailer' ? { retailer: facility } : role === 'processor' ? { processor: facility } : {};
    jobs.push(Promise.all([
      Order.countDocuments({ ...om, status: { $in: ['placed', 'accepted', 'dispatched'] } }),
      Order.countDocuments({ ...om, status: 'delivered', deliveredAt: { $gte: daysAgo(30) } }),
      Order.find(om).sort({ createdAt: -1 }).limit(5).populate('retailer processor', 'name code').lean(),
    ]).then(([open, delivered30d, recent]) => { out.orders = { open, delivered30d, recent }; }));
  }

  await Promise.all(jobs);
  cache.set(key, { at: Date.now(), value: out });
  return out;
}
