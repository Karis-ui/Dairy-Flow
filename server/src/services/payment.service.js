import mongoose from 'mongoose';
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

  const session = await mongoose.startSession();
  let cycle;
  try {
    await session.withTransaction(async () => {
      const code = await codes.cycle(periodStart);

      const claim = await Lot.updateMany(
        { status: { $in: ['accepted', 'conditional'] }, paymentStatus: 'unpaid',
          collectedAt: { $gte: periodStart, $lte: periodEnd } },
        { paymentStatus: 'in_cycle' },
        { session },
      );
      if (!claim.modifiedCount) {
        throw ApiError.badRequest('There are no payable deliveries in that period');
      }

      [cycle] = await PayCycle.create([{
        code, periodStart, periodEnd, notes, createdBy: actor.id,
      }], { session });

      await Lot.updateMany(
        { paymentStatus: 'in_cycle', collectedAt: { $gte: periodStart, $lte: periodEnd }, cycle: { $exists: false } },
        { cycle: cycle._id },
        { session },
      );

      const groups = await Lot.aggregate([
        { $match: { cycle: cycle._id } },
        { $group: {
          _id: '$farmer',
          lots: { $push: '$_id' },
          volumeL: { $sum: '$volumeL' },
          grossMinor: { $sum: '$amountMinor' },
          fatWeighted: { $sum: { $multiply: [{ $ifNull: ['$fatPct', 0] }, '$volumeL'] } },
        } },
      ]).session(session);

      const farmers = await Farmer.find({ _id: { $in: groups.map((g) => g._id) } })
        .select('advanceBalanceMinor').session(session).lean();
      const advanceOf = new Map(farmers.map((f) => [String(f._id), f.advanceBalanceMinor || 0]));

      const lines = groups.map((g) => {
        const d = computeDeductions(g.grossMinor, advanceOf.get(String(g._id)), settings.pricing);
        return {
          cycle: cycle._id,
          farmer: g._id,
          lots: g.lots,
          volumeL: round2(g.volumeL),
          avgFatPct: g.volumeL ? round2(g.fatWeighted / g.volumeL) : null,
          grossMinor: g.grossMinor,
          deductions: d.deductions,
          netMinor: d.netMinor,
        };
      });

      await Payment.insertMany(lines, { session });

      cycle.totals = {
        farmers: lines.length,
        volumeL: round2(lines.reduce((s, l) => s + l.volumeL, 0)),
        grossMinor: lines.reduce((s, l) => s + l.grossMinor, 0),
        deductionsMinor: lines.reduce((s, l) => s + (l.grossMinor - l.netMinor), 0),
        netMinor: lines.reduce((s, l) => s + l.netMinor, 0),
      };
      await cycle.save({ session });
    });
  } finally {
    await session.endSession();
  }
  return cycle;
}

async function move(id, from, to, patch) {
  const cycle = await PayCycle.findOneAndUpdate(
    { _id: id, status: { $in: [].concat(from) } },
    { status: to, ...patch },
    { new: true },
  );
  if (!cycle) {
    const exists = await PayCycle.findById(id).select('status').lean();
    if (!exists) throw ApiError.notFound('Pay cycle not found');
    throw ApiError.conflict(`This cycle is ${exists.status.replace('_', ' ')} and cannot move to ${to.replace('_', ' ')}`);
  }
  return cycle;
}

export const submitCycle = (id, actor) => move(id, 'draft', 'pending_approval', { submittedBy: actor.id });

export async function approveCycle(id, actor) {
  const c = await PayCycle.findById(id).select('createdBy').lean();
  if (!c) throw ApiError.notFound('Pay cycle not found');
  if (String(c.createdBy) === actor.id) {
    throw new ApiError(403, 'SEPARATION_OF_DUTIES', 'A different person must approve this cycle');
  }
  return move(id, 'pending_approval', 'approved', { approvedBy: actor.id, approvedAt: new Date() });
}

export async function cancelCycle(id) {
  if (await Payment.exists({ cycle: id, status: { $in: ['paid', 'processing'] } })) {
    throw ApiError.conflict('Some payouts are already in flight or settled; this cycle cannot be cancelled');
  }
  const cycle = await move(id, ['draft', 'pending_approval', 'approved'], 'cancelled', {});
  await Lot.updateMany({ cycle: id }, { paymentStatus: 'unpaid', cycle: null });
  return cycle;
}

export async function payCycle(id, actor) {
  const cycle = await PayCycle.findById(id);
  if (!cycle) throw ApiError.notFound('Pay cycle not found');
  if (cycle.status !== 'approved') throw ApiError.conflict('Only an approved cycle can be paid');

  const locked = await PayCycle.findOneAndUpdate(
    { _id: id, status: 'approved', paying: { $ne: true } },
    { paying: true, payingStartedAt: new Date() },
    { new: true },
  );
  if (!locked) throw ApiError.conflict('A payout is already in progress for this cycle');

  try {
    const lines = await Payment.find({
      cycle: id,
      $or: [
        { status: 'pending' },
        { status: 'failed', retryable: true },
      ],
    }).populate('farmer', 'name phone payment memberNo');

    for (let i = 0; i < lines.length; i += 3) {
      await Promise.all(lines.slice(i, i + 3).map(async (line) => {
        const res = await paymentProvider.send({
          account: line.farmer.payment?.account || line.farmer.phone,
          amountMinor: line.netMinor,
          reference: `${cycle.code}-${line.farmer.memberNo}`,
        });

        if (!res.ok) {
          await Payment.updateOne({ _id: line._id }, {
            status: 'failed',
            failureReason: res.error,
            retryable: true,
          });
          return;
        }

        if (paymentProvider.isAsync) {
          await Payment.updateOne({ _id: line._id }, {
            status: 'processing',
            conversationId: res.conversationId,
            originatorConversationId: res.originatorConversationId,
            failureReason: null,
            retryable: false,
          });
          return;
        }

        const claimed = await Payment.findOneAndUpdate(
          { _id: line._id, status: { $ne: 'paid' } },
          { status: 'paid', providerRef: res.ref, paidAt: new Date(), failureReason: null },
          { new: true },
        );
        if (claimed) {
          const advance = line.deductions.find((d) => d.type === 'advance')?.amountMinor || 0;
          if (advance) await Farmer.updateOne({ _id: line.farmer._id }, { $inc: { advanceBalanceMinor: -advance } });
          sendSms(line.farmer.phone,
            `DairyTrace: KES ${(line.netMinor / 100).toFixed(2)} paid for ${round2(line.volumeL)} L (${cycle.code}). Ref ${res.ref}.`);
        }
      }));
    }

    if (!paymentProvider.isAsync) await finalizeCycleIfDone(cycle, actor);
    return { cycle, async: paymentProvider.isAsync };
  } finally {
    await PayCycle.updateOne({ _id: id }, { paying: false, payingStartedAt: null });
  }
}


export async function applyProviderResult(outcome) {
  if (!outcome || outcome.kind == null || outcome.kind === 'invalid') {
    return { handled: false, reason: 'invalid_payload' };
  }
  if (!outcome.conversationId) {
    return { handled: false, reason: 'missing_conversation' };
  }

  const payment = await Payment.findOne({ conversationId: outcome.conversationId })
    .populate('farmer', 'name phone payment memberNo')
    .populate('cycle', 'code status');

  if (!payment) {
    return { handled: false, reason: 'unknown_conversation' };
  }
  if (payment.status === 'paid') {
    return { handled: true, idempotent: true, status: 'paid', payment };
  }

  if (outcome.kind === 'timeout') {
    await Payment.updateOne({ _id: payment._id }, {
      status: 'pending_reconcile',
      reconcileReason: 'M-Pesa timeout callback received',
      callbackReceivedAt: new Date(),
    });
    return { handled: true, status: 'pending_reconcile', payment };
  }

  if (outcome.resultCode !== 0) {
    await Payment.updateOne({ _id: payment._id }, {
      status: 'failed',
      failureReason: outcome.resultDesc || `M-Pesa result code ${outcome.resultCode}`,
      retryable: false,
      callbackReceivedAt: new Date(),
    });
    return { handled: true, status: 'failed', payment };
  }

  if (outcome.amountMinor == null || outcome.amountMinor !== payment.netMinor) {
    await Payment.updateOne({ _id: payment._id }, {
      status: 'pending_reconcile',
      reconcileReason: `Amount mismatch: expected ${payment.netMinor}, got ${outcome.amountMinor}`,
      callbackReceivedAt: new Date(),
    });
    return { handled: true, status: 'pending_reconcile', payment };
  }

  const claimed = await Payment.findOneAndUpdate(
    { _id: payment._id, status: { $ne: 'paid' } },
    {
      status: 'paid',
      providerRef: outcome.receipt,
      paidAt: new Date(),
      callbackReceivedAt: new Date(),
      failureReason: null,
      reconcileReason: null,
    },
    { new: true },
  );

  if (claimed) {
    const advance = payment.deductions.find((d) => d.type === 'advance')?.amountMinor || 0;
    if (advance) await Farmer.updateOne({ _id: payment.farmer._id }, { $inc: { advanceBalanceMinor: -advance } });
    sendSms(payment.farmer.phone,
      `DairyTrace: KES ${(payment.netMinor / 100).toFixed(2)} paid for ${round2(payment.volumeL)} L (${payment.cycle.code}). Ref ${outcome.receipt}.`);
    await finalizeCycleIfDone(payment.cycle, { id: null, name: 'System' });
  }

  return { handled: true, status: 'paid', payment };
}

async function finalizeCycleIfDone(cycle, actor) {
  if (!cycle?._id) return;
  const remaining = await Payment.countDocuments({ cycle: cycle._id, status: { $ne: 'paid' } });
  if (remaining !== 0) return;

  const claimed = await PayCycle.findOneAndUpdate(
    { _id: cycle._id, status: 'approved' },
    { status: 'paid', paidAt: new Date(), paidBy: actor?.id || null },
    { new: true },
  );
  if (!claimed) return;

  await Lot.updateMany({ cycle: claimed._id }, { paymentStatus: 'paid' });
  const paidLots = await Lot.find({ cycle: claimed._id }).select('code').limit(500).lean();
  await Promise.all(paidLots.map((l) => recordEvent({
    subjectType: 'lot',
    subjectCode: l.code,
    type: 'paid',
    actor: actor?.id || null,
    data: { cycle: claimed.code },
  })));
}

export async function resolveReconcile(paymentId, { action, note, receipt }, actor) {
  const payment = await Payment.findById(paymentId).populate('farmer', 'name phone').populate('cycle', 'code status');
  if (!payment) throw ApiError.notFound('Payment not found');
  if (payment.status !== 'pending_reconcile') throw ApiError.conflict('Only pending_reconcile payments can be resolved');

  if (action === 'mark_paid') {
    if (!receipt) throw ApiError.badRequest('A receipt is required to mark paid');
    await Payment.updateOne({ _id: payment._id }, {
      status: 'paid',
      providerRef: receipt,
      paidAt: new Date(),
      reconcileReason: note || null,
      failureReason: null,
    });
    const advance = payment.deductions.find((d) => d.type === 'advance')?.amountMinor || 0;
    if (advance) await Farmer.updateOne({ _id: payment.farmer._id }, { $inc: { advanceBalanceMinor: -advance } });
    await finalizeCycleIfDone(payment.cycle, actor);
  } else if (action === 'mark_failed') {
    await Payment.updateOne({ _id: payment._id }, {
      status: 'failed',
      reconcileReason: note || 'Manually marked failed',
      retryable: true,
    });
  } else if (action === 'retry') {
    await Payment.updateOne({ _id: payment._id }, {
      status: 'pending',
      reconcileReason: note || null,
      retryable: false,
      conversationId: undefined,
      originatorConversationId: undefined,
    });
  } else {
    throw ApiError.badRequest('Unknown action: must be mark_paid, mark_failed, or retry');
  }
  return Payment.findById(payment._id).lean();
}