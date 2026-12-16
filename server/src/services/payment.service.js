import { PayCycle, Payment } from '../models/Payments.js';
import { Lot } from '../models/Lot.js';
import { Farmer } from '../models/Farmer.js';
import { codes } from '../models/Counter.js';
import { getSettings } from '../models/Settings.js';
import { computeDeductions } from './pricing.service.js';
import { paymentProvider } from './payments/provider.js';
import { sendSms } from './notify.service.js';
import { recordEvent } from './trace.service.js';
import { ApiError } from '../utils/ApiError.js';
import { round2 } from '../utils/helpers.js';

export async function generateCycle({ periodStart, periodEnd, notes }, actor) {
  if (periodEnd <= periodStart) throw ApiError.badRequest('The period must end after it starts');
  const settings = await getSettings();
  const cycle = await PayCycle.create({ code: await codes.cycle(periodStart), periodStart, periodEnd, notes, createdBy: actor.id });

  // Claim every payable, unpaid lot in the period in a single atomic update. What we claim is exactly what we pay.
  const claim = await Lot.updateMany(
    { status: { $in: ['accepted', 'conditional'] }, paymentStatus: 'unpaid', collectedAt: { $gte: periodStart, $lte: periodEnd } },
    { paymentStatus: 'in_cycle', cycle: cycle._id },
  );
  if (!claim.modifiedCount) {
    await PayCycle.deleteOne({ _id: cycle._id });
    throw ApiError.badRequest('There are no payable deliveries in that period');
  }

  const groups = await Lot.aggregate([
    { $match: { cycle: cycle._id } },
    { $group: { _id: '$farmer', lots: { $push: '$_id' }, volumeL: { $sum: '$volumeL' }, grossMinor: { $sum: '$amountMinor' }, fatWeighted: { $sum: { $multiply: [{ $ifNull: ['$fatPct', 0] }, '$volumeL'] } } } },
  ]);
  const farmers = await Farmer.find({ _id: { $in: groups.map((g) => g._id) } }).select('advanceBalanceMinor').lean();
  const advanceOf = new Map(farmers.map((f) => [String(f._id), f.advanceBalanceMinor || 0]));

  const lines = groups.map((g) => {
    const d = computeDeductions(g.grossMinor, advanceOf.get(String(g._id)), settings.pricing);
    return {
      cycle: cycle._id, farmer: g._id, lots: g.lots, volumeL: round2(g.volumeL), avgFatPct: g.volumeL ? round2(g.fatWeighted / g.volumeL) : null,
      grossMinor: g.grossMinor, deductions: d.deductions, netMinor: d.netMinor,
    };
  });
  await Payment.insertMany(lines);
  cycle.totals = {
    farmers: lines.length,
    volumeL: round2(lines.reduce((s, l) => s + l.volumeL, 0)),
    grossMinor: lines.reduce((s, l) => s + l.grossMinor, 0),
    deductionsMinor: lines.reduce((s, l) => s + (l.grossMinor - l.netMinor), 0),
    netMinor: lines.reduce((s, l) => s + l.netMinor, 0),
  };
  await cycle.save();
  return cycle;
}

async function move(id, from, to, patch) {
  const cycle = await PayCycle.findOneAndUpdate({ _id: id, status: { $in: [].concat(from) } }, { status: to, ...patch }, { new: true });
  if (!cycle) {
    const exists = await PayCycle.findById(id).select('status').lean();
    if (!exists) throw ApiError.notFound('Pay cycle not found');
    throw ApiError.conflict(`This cycle is ${exists.status.replace('_', ' ')} and cannot move to ${to.replace('_', ' ')}`);
  }
  return cycle;
}

export const submitCycle = (id, actor) => move(id, 'draft', 'pending_approval', { submittedBy: actor.id });

/** Maker-checker: the person who created the cycle can never approve it. */
export async function approveCycle(id, actor) {
  const c = await PayCycle.findById(id).select('createdBy').lean();
  if (!c) throw ApiError.notFound('Pay cycle not found');
  if (String(c.createdBy) === actor.id) throw new ApiError(403, 'SEPARATION_OF_DUTIES', 'A different person must approve this cycle');
  return move(id, 'pending_approval', 'approved', { approvedBy: actor.id, approvedAt: new Date() });
}

export async function cancelCycle(id) {
  if (await Payment.exists({ cycle: id, status: 'paid' })) throw ApiError.conflict('Some payments were already sent, so this cycle cannot be cancelled');
  const cycle = await move(id, ['draft', 'pending_approval', 'approved'], 'cancelled', {});
  await Lot.updateMany({ cycle: id }, { paymentStatus: 'unpaid', cycle: null });
  return cycle;
}

/** Pay every unsettled line. Safe to call again: already-paid lines are skipped, failed ones are retried. */
export async function payCycle(id, actor) {
  const cycle = await PayCycle.findById(id);
  if (!cycle) throw ApiError.notFound('Pay cycle not found');
  if (cycle.status !== 'approved') throw ApiError.conflict('Only an approved cycle can be paid');

  const lines = await Payment.find({ cycle: id, status: { $ne: 'paid' } }).populate('farmer', 'name phone payment memberNo');
  for (let i = 0; i < lines.length; i += 5) {
    await Promise.all(lines.slice(i, i + 5).map(async (line) => {
      const res = await paymentProvider.send({
        method: line.farmer.payment?.method, account: line.farmer.payment?.account || line.farmer.phone,
        amountMinor: line.netMinor, reference: `${cycle.code}-${line.farmer.memberNo}`,
      });
      if (!res.ok) { await Payment.updateOne({ _id: line._id }, { status: 'failed', failureReason: res.error }); return; }
      const claimed = await Payment.findOneAndUpdate({ _id: line._id, status: { $ne: 'paid' } }, { status: 'paid', providerRef: res.ref, paidAt: new Date(), failureReason: null });
      if (!claimed) return;
      const advance = line.deductions.find((d) => d.type === 'advance')?.amountMinor || 0;
      if (advance) await Farmer.updateOne({ _id: line.farmer._id }, { $inc: { advanceBalanceMinor: -advance } });
      sendSms(line.farmer.phone, `DairyTrace: KES ${(line.netMinor / 100).toFixed(2)} paid for ${round2(line.volumeL)} L (${cycle.code}). Ref ${res.ref}.`);
    }));
  }

  const remaining = await Payment.countDocuments({ cycle: id, status: { $ne: 'paid' } });
  if (remaining === 0) {
    cycle.status = 'paid'; cycle.paidAt = new Date(); cycle.paidBy = actor.id;
    await cycle.save();
    await Lot.updateMany({ cycle: id }, { paymentStatus: 'paid' });
    const paidLots = await Lot.find({ cycle: id }).select('code').limit(500).lean();
    await Promise.all(paidLots.map((l) => recordEvent({ subjectType: 'lot', subjectCode: l.code, type: 'paid', actor: actor.id, data: { cycle: cycle.code } })));
  }
  return { cycle, failed: remaining };
}
