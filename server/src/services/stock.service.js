import { LotStock } from '../models/LotStock.js';

const EPS = 1e-6;

export const putStock = (lot, facility, tank, volumeL) =>
  LotStock.updateOne({ lot, facility, tank: tank || null }, { $inc: { volumeL } }, { upsert: true });

/** Conditional atomic decrement: returns false (and changes nothing) when there is not enough stock. */
export async function takeStock(lot, facility, tank, volumeL) {
  const res = await LotStock.updateOne(
    { lot, facility, tank: tank || null, volumeL: { $gte: volumeL - EPS } },
    { $inc: { volumeL: -volumeL } },
  );
  return res.modifiedCount === 1;
}

/** Take several rows or none. Rolls back what it already took if any row is short. */
export async function takeMany(rows, facility) {
  const taken = [];
  for (const r of rows) {
    if (await takeStock(r.lot, facility, r.tank, r.volumeL)) taken.push(r);
    else {
      await Promise.all(taken.map((t) => putStock(t.lot, facility, t.tank, t.volumeL)));
      return false;
    }
  }
  return true;
}

export async function tankLoads(tankIds) {
  const rows = await LotStock.aggregate([
    { $match: { tank: { $in: tankIds }, volumeL: { $gt: 0 } } },
    { $group: { _id: '$tank', volumeL: { $sum: '$volumeL' }, lots: { $sum: 1 } } },
  ]);
  return new Map(rows.map((r) => [String(r._id), r]));
}
