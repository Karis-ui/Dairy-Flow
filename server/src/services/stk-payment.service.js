import { Order } from '../models/Order.js';
import { paymentProvider } from './payments/provider.js';
import { logger } from '../config/logger.js';
import { ApiError } from '../utils/ApiError.js';
import { audit } from './audit.service.js';
import { env } from '../config/env.js';
import { amountMinor } from './pricing.service.js';

export async function initiateStkPayment(actor, orderId) {
  const order = await Order.findById(orderId);
  if (!order) throw ApiError.notFound('Order not found');
  if (order.payment.status === 'paid') throw ApiError.conflict('Order is already paid');
  if (order.payment.status === 'pending') throw ApiError.conflict('An STK prompt is already in flight for this order');
  if (order.status === 'cancelled') throw ApiError.conflict('Order is cancelled');

  const phone = order.payment.msisdn;
  if (!phone) throw ApiError.badRequest('No phone number on file for this order');
  const callbackUrl = `${env.MPESA_STK_CALLBACK_URL}/${env.MPESA_CALLBACK_SECRET}/stk`;
  const res = await paymentProvider.stkPush({
    phone,
    amountMinor: order.totalMinor,
    accountReference: order.code.slice(0, 12),
    description: `Order ${order.code}`.slice(0, 13),
    callbackUrl,
  });

  if (!res.ok) {
    await Order.updateOne({ _id: order._id }, {
      'payment.status': 'failed',
      'payment.reconcileNote': res.error,
    });
    throw new ApiError(502, 'STK_FAILED', res.error);
  }

  await Order.updateOne({ _id: order._id }, {
    'payment.status': 'pending',
    'payment.method': 'mpesa_stk',
    'payment.checkoutRequestId': res.checkoutRequestId,
    'payment.merchantRequestId': res.merchantRequestId,
    'payment.stkInitiatedAt': new Date(),
    'payment.reconcileNote': null,
  });

  await audit(
    { user: actor, ip: null, id: null },
    'order.stk.initiated', 'order', order._id,
    { code: order.code, checkoutRequestId: res.checkoutRequestId, amountMinor: order.totalMinor },
  ).catch(() => { });
  return {
    checkoutRequestId: res.checkoutRequestId,
    customerMessage: res.customerMessage,
    orderCode: order.code,
  };
}

export async function applyStkCallback(outcome) {
  if (!outcome?.checkoutRequestId) return { handled: false, reason: 'invalid' };
  const order = await Order.findOne({ 'payment.checkoutRequestId': outcome.checkoutRequestId });
  if (!order) {
    logger.warn({ outcome }, 'STK callback for unknown CheckoutRequestID');
    return { handled: false, reason: 'unknown_checkout' };
  }

  if (order.payment.status === 'paid' && order.payment.transId !== outcome.receipt) {
    await Order.updateOne({ _id: order._id }, {
      'payment.status': 'reconciled',
      'payment.reconcileNote': `Second STK receipt: ${outcome.receipt} (first: ${order.payment.transId})`,
    });
    return { handled: true, status: 'reconciled', duplicate: true };
  }

  if (outcome.resultCode !== 0) {
    await Order.updateOne({ _id: order._id }, {
      'payment.status': 'failed',
      'payment.stkResultCode': outcome.resultCode,
      'payment.stkResultDesc': outcome.resultDesc,
      'payment.stkPhone': outcome.phone,
      'payment.reconcileNote': outcome.resultDesc || `STK result code ${outcome.resultCode}`,
    });
    return { handled: true, status: 'failed', resultCode: outcome.resultCode };
  }

  if (outcome.amountMinor == null || outcome.amountMinor !== order.totalMinor) {
    await Order.updateOne({ _id: order._id }, {
      'payment.status': 'reconciled',
      'payment.transId': outcome.receipt,
      'payment.amountMinor': outcome.amountMinor,
      'payment.stkResultCode': outcome.resultCode,
      'payment.stkResultDesc': outcome.resultDesc,
      'payment.stkPhone': outcome.phone,
      'payment.paidAt': new Date(),
      'payment.reconcileNote': `Amount mismatch: expected ${order.totalMinor}, received ${outcome.amountMinor}`,
    });
    return { handled: true, status: 'reconciled', amountMismatch: true };
  }

  if (!outcome.receipt) {
    await Order.updateOne({ _id: order._id }, {
      'payment.status': 'reconciled',
      'payment.amountMinor': outcome.amountMinor,
      'payment.stkResultCode': outcome.resultCode,
      'payment.stkResultDesc': outcome.resultDesc,
      'payment.stkPhone': outcome.phone,
      'payment.paidAt': new Date(),
      'payment.reconcileNote': 'STK success callback did not include a M-Pesa receipt',
    });
    return { handled: true, status: 'reconciled', missingReceipt: true };
  }

  const claimed = await Order.findOneAndUpdate(
    {
      _id: order._id,
      'payment.status': { $ne: 'paid' },
      'payment.checkoutRequestId': outcome.checkoutRequestId,
    },
    {
      'payment.status': 'paid',
      'payment.transId': outcome.receipt,
      'payment.amountMinor': outcome.amountMinor,
      'payment.stkResultCode': outcome.resultCode,
      'payment.stkResultDesc': outcome.resultDesc,
      'payment.stkPhone': outcome.phone,
      'payment.paidAt': new Date(),
      'payment.reconcileNote': null,
    },
    { new: true },
  );

  if (claimed) {
    await audit(
      { user: { id: null, name: 'M-Pesa STK', role: 'system' }, ip: null, id: null },
      'order.stk.paid', 'order', order._id,
      { code: order.code, receipt: outcome.receipt, amountMinor: outcome.amountMinor },
    ).catch(() => { });
    return { handled: true, status: 'paid', idempotent: false };
  }

  return { handled: true, status: 'paid', idempotent: true };
}

export async function reconcileStkPayment(orderId) {
  const order = await Order.findById(orderId);
  if (!order) throw ApiError.notFound('Order not found');
  if (order.payment.status !== 'pending' && order.payment.status !== 'timeout') {
    throw ApiError.conflict('Only pending or timeout STK payments can be reconciled');
  }
  if (!order.payment.checkoutRequestId) {
    throw ApiError.badRequest('No CheckoutRequestID on this payment');
  }

  const query = await paymentProvider.stkQuery(order.payment.checkoutRequestId);
  if (!query.ok) throw ApiError(502, 'STK_QUERY_FAILED', query.error);

  if (query.resultCode === 0) {
    const outcome = {
      kind: 'stk_callback',
      checkoutRequestId: order.payment.checkoutRequestId,
      resultCode: 0,
      resultDesc: query.resultDesc,
      receipt: null,
      amountMinor: null,
      phone: null,
      transTime: null,
    };
    await Order.updateOne({ _id: order._id }, {
      'payment.status': 'reconciled',
      'payment.reconcileNote': 'STK Query says SUCCESS but no callback receipt received; verify on M-Pesa portal',
    });
    return { handled: true, status: 'reconciled', query };
  }

  if (query.resultCode === 1037 || query.resultCode === 1032 || query.resultCode === 2001) {
    await Order.updateOne({ _id: order._id }, {
      'payment.status': 'failed',
      'payment.stkResultCode': query.resultCode,
      'payment.stkResultDesc': query.resultDesc,
    });
    return { handled: true, status: 'failed', query };
  }
  return { handled: false, status: 'still_pending', query };
}