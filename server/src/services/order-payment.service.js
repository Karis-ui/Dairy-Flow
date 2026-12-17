import { Order } from '../models/Order.js';
import { logger } from '../config/logger.js';
import { audit } from './audit.service.js';

export async function applyC2BConfirmation(outcome) {
  if (!outcome?.transId) return { handled: false, reason: 'invalid' };

  const order = outcome.billRefNumber
    ? await Order.findOne({ code: outcome.billRefNumber })
    : null;

  if (!order) {
    logger.warn({ outcome }, 'C2B payment for unknown order');
    return { handled: false, reason: 'unknown_order' };
  }

  if (order.payment.status === 'paid' && order.payment.transId !== outcome.transId) {
    logger.warn(
      { order: order.code, existing: order.payment.transId, incoming: outcome.transId },
      'Duplicate payment for an already-paid order',
    );
    await Order.updateOne({ _id: order._id }, {
      'payment.status': 'reconciled',
      'payment.reconcileNote': `Second payment received: ${outcome.transId} (KES ${(outcome.amountMinor / 100).toFixed(2)}). First: ${order.payment.transId}`,
    });
    return { handled: true, status: 'reconciled', duplicate: true };
  }

  if (order.payment.transId === outcome.transId) {
    return { handled: true, idempotent: true, status: order.payment.status };
  }

  if (outcome.amountMinor == null || outcome.amountMinor !== order.totalMinor) {
    await Order.updateOne({ _id: order._id }, {
      'payment.status': 'reconciled',
      'payment.transId': outcome.transId,
      'payment.amountMinor': outcome.amountMinor,
      'payment.billRefNumber': outcome.billRefNumber,
      'payment.msisdn': outcome.msisdn,
      'payment.paidAt': outcome.transTime || new Date(),
      'payment.reconcileNote': `Amount mismatch: expected ${order.totalMinor}, received ${outcome.amountMinor}`,
    });
    return { handled: true, status: 'reconciled', amountMismatch: true };
  }

  const claimed = await Order.findOneAndUpdate(
    { _id: order._id, 'payment.status': { $ne: 'paid' } },
    {
      'payment.status': 'paid',
      'payment.transId': outcome.transId,
      'payment.amountMinor': outcome.amountMinor,
      'payment.billRefNumber': outcome.billRefNumber,
      'payment.msisdn': outcome.msisdn,
      'payment.paidAt': outcome.transTime || new Date(),
      'payment.reconcileNote': null,
    },
    { new: true },
  );

  if (claimed) {
    await audit(
      { user: { id: null, name: 'M-Pesa C2B', role: 'system' }, ip: null, id: null },
      'order.payment.paid', 'order', order._id,
      { code: order.code, transId: outcome.transId, amountMinor: outcome.amountMinor },
    ).catch(() => {});
  }
  return { handled: true, status: 'paid' };
}

export async function validateC2B(billRefNumber) {
  if (!billRefNumber) return { ok: false, reason: 'BillRefNumber is required' };

  const order = await Order.findOne({ code: String(billRefNumber).trim().toUpperCase() }).lean();
  if (!order) return { ok: false, reason: 'Order not found' };
  if (order.status === 'cancelled') return { ok: false, reason: 'Order is cancelled' };
  if (order.payment.status === 'paid') return { ok: false, reason: 'Order is already paid' };

  return { ok: true };
}