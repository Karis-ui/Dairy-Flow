import { Transfer } from '../models/Transfer.js';
import { Lot } from '../models/Lot.js';
import { Facility } from '../models/Facility.js';
import { Tank } from '../models/Tank.js';
import { Alert } from '../models/Trace.js';
import { codes } from '../models/Counter.js';
import { putStock, takeMany, tankLoads } from './stock.service.js';
import { recordEvent } from './trace.service.js';
import { ApiError } from '../utils/ApiError.js';
import { round2 } from '../utils/helpers.js';

const DISPUTE_PCT = 2;

export async function createTransfer(input, actor) {
  const { from, to, items, vehicle, driver, dispatchTempC, notes } = input;
  if (from === to) throw ApiError.badRequest('Choose two different facilities');
  if (actor.role !== 'admin' && actor.facility !== String(from)) throw ApiError.forbidden('You can only dispatch from your own facility');

  const facilities = await Facility.find({ _id: { $in: [from, to] }, status: 'active' }).select('type').lean();
  if (facilities.length !== 2) throw ApiError.notFound('Facility not found');

  const lots = await Lot.find({ _id: { $in: items.map((i) => i.lot) } }).select('code status').lean();
  const byId = new Map(lots.map((l) => [String(l._id), l]));
  for (const it of items) {
    const l = byId.get(String(it.lot));
    if (!l) throw ApiError.notFound('Lot not found');
    if (!['accepted', 'conditional'].includes(l.status)) throw ApiError.conflict(`${l.code} has not passed intake testing`);
  }

  const rows = items.map((i) => ({ lot: i.lot, tank: i.tank || null, volumeL: i.volumeL }));
  if (!(await takeMany(rows, from))) throw ApiError.conflict('Not enough stock for one of the lots. Refresh and try again.');

  const dispatchedAt = new Date();
  const totalVolumeL = round2(items.reduce((s, i) => s + i.volumeL, 0));
  let transfer;
  try {
    transfer = await Transfer.create({
      code: await codes.transfer(dispatchedAt), from, to, items: rows, totalVolumeL, vehicle, driver,
      dispatchedAt, dispatchTempC, notes, createdBy: actor.id,
    });
  } catch (err) {
    await Promise.all(rows.map((r) => putStock(r.lot, from, r.tank, r.volumeL))); // give the milk back
    throw err;
  }
  await Promise.all(rows.map((r) => recordEvent({
    subjectType: 'lot', subjectCode: byId.get(String(r.lot)).code, type: 'dispatched', facility: from, actor: actor.id,
    data: { transfer: transfer.code, to: String(to), volumeL: r.volumeL, vehicle: vehicle || null },
  })));
  return transfer;
}

export async function receiveTransfer(id, input, actor) {
  const { receivedVolumeL, toTank, receiveTempC, notes } = input;
  const existing = await Transfer.findById(id).lean();
  if (!existing) throw ApiError.notFound('Transfer not found');
  if (actor.role !== 'admin' && actor.facility !== String(existing.to)) throw ApiError.forbidden('Only the receiving facility can accept this transfer');

  if (toTank) {
    const tank = await Tank.findOne({ _id: toTank, facility: existing.to, status: 'active' }).lean();
    if (!tank) throw ApiError.badRequest('That tank does not belong to the receiving facility');
    const load = (await tankLoads([tank._id])).get(String(tank._id))?.volumeL || 0;
    if (load + receivedVolumeL > tank.capacityL + 1e-6) {
      throw ApiError.conflict(`${tank.name} has room for ${round2(tank.capacityL - load)} L only`);
    }
  }

  const varianceL = round2(existing.totalVolumeL - receivedVolumeL);
  const variancePct = existing.totalVolumeL ? Math.abs(varianceL / existing.totalVolumeL) * 100 : 0;
  const status = variancePct > DISPUTE_PCT ? 'disputed' : 'received';

  // Claim atomically so two clicks can never add the milk twice.
  const claimed = await Transfer.findOneAndUpdate(
    { _id: id, status: 'in_transit' },
    { status, receivedAt: new Date(), receivedVolumeL, varianceL, receiveTempC, toTank: toTank || null, receivedBy: actor.id, ...(notes ? { notes } : {}) },
    { new: true },
  );
  if (!claimed) throw ApiError.conflict('This transfer has already been received');

  const factor = existing.totalVolumeL ? receivedVolumeL / existing.totalVolumeL : 0;
  const lots = await Lot.find({ _id: { $in: existing.items.map((i) => i.lot) } }).select('code').lean();
  const codeOf = new Map(lots.map((l) => [String(l._id), l.code]));
  await Promise.all(existing.items.map(async (it) => {
    const vol = round2(it.volumeL * factor);
    await putStock(it.lot, existing.to, toTank, vol);
    await recordEvent({
      subjectType: 'lot', subjectCode: codeOf.get(String(it.lot)), type: 'received', facility: existing.to, actor: actor.id,
      data: { transfer: existing.code, volumeL: vol, shrinkL: round2(it.volumeL - vol), tank: toTank ? String(toTank) : null, tempC: receiveTempC ?? null },
    });
  }));

  if (status === 'disputed') {
    await Alert.create({
      type: 'transfer_variance', severity: 'warning', facility: existing.to,
      title: `${existing.code}: ${Math.abs(varianceL)} L ${varianceL > 0 ? 'short' : 'over'}`,
      message: `Dispatched ${existing.totalVolumeL} L, received ${receivedVolumeL} L (${variancePct.toFixed(1)}%).`,
    });
  }
  return claimed;
}
