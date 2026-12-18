import { Router } from 'express';
import { createHash, timingSafeEqual } from 'node:crypto';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { AuditLog } from '../models/Trace.js';
import { asyncHandler } from '../utils/helpers.js';
import { ApiError } from '../utils/ApiError.js';
import { parseC2BConfirmation, parseResult, parseTimeout } from '../services/payments/provider.js';
import { applyProviderResult } from '../services/payment.service.js';
import { applyC2BConfirmation, validateC2B } from '../services/order-payment.service.js';
import { parseStkCallback } from '../services/payments/provider.js';
import { applyStkCallback, reconcileStkPayment } from '../services/stk-payment.service.js';

const router = Router();
const sha = (s) => createHash('sha256').update(String(s)).digest();
const ACK = { ResultCode: 0, ResultDesc: 'Accepted' };

function guard(req, _res, next) {
  const expected = env.MPESA_CALLBACK_SECRET;
  const ips = (env.MPESA_ALLOWED_IPS || '').split(',').map((s) => s.trim()).filter(Boolean);
  const secretOk = !!expected && timingSafeEqual(sha(req.params.secret), sha(expected));
  const ipOk = !ips.length || ips.includes(req.ip);
  if (env.PAYMENT_PROVIDER !== 'mpesa' || !secretOk || !ipOk) return next(ApiError.notFound('Route not found'));
  next();
}

for (const kind of ['result', 'timeout']) {
  router.post(`/mpesa/:secret/${kind}`, guard, asyncHandler(async (req, res) => {
    const parsed = kind === 'timeout' ? parseTimeout(req.body) : parseResult(req.body);
    if (parsed) {
      const out = await applyProviderResult(parsed);
      if (out.handled) {
        AuditLog.create({
          actorName: 'M-Pesa callback',
          action: `payment.callback.${kind}`,
          entity: 'payment',
          entityId: String(out.payment?._id),
          meta: { code: parsed.resultCode, outcome: out.status },
          ip: req.ip,
          requestId: req.id,
        })
          .catch((err) => logger.error({ err }, 'audit write failed'));
      } else logger.warn({ originatorId: parsed.originatorConversationId }, 'M-Pesa callback for an unknown payment');
    }
    res.json(ACK);
  }));
}

router.post('/mpesa/:secret/c2b/validation', guard, asyncHandler(async (req, res) => {
  try {
    const check = await validateC2B(req.body?.BillRefNumber);
    if (!check.ok) {
      logger.warn({ body: req.body, reason: check.reason }, 'C2B validation rejected');
      return res.status(200).json({ ResultCode: 1, ResultDesc: check.reason });
    }
    return res.status(200).json({ ResultCode: 1, ResultDesc: 'Accepted' });
  } catch (err) {
    logger.error({ err }, 'C2B validation error.');
    return res.status(200).json({ ResultCode: 1, ResultDesc: 'Validation error' });
  }
}));

router.post('/mpesa/:secret/c2b/confirmation', guard, asyncHandler(async (req, res) => {
  res.status(200).json({ ResultCode: 0, ResultDesc: 'Accepted' });
  try {
    const outcome = parseC2BConfirmation(req.body);
    if (!outcome) {
      logger.warn({ body: req.body }, 'C2B confirmation payload could not be parsed');
      return;
    }
    const result = await applyC2BConfirmation(outcome);
    if (result.handled) {
      AuditLog.create({
        actorName: 'M-Pesa C2B',
        action: 'order.payment.confirmation',
        entity: 'order',
        entityId: null,
        meta: { transId: outcome.transId, billRef: outcome.billRefNumber, outcome: result.status },
        ip: req.ip,
        requestId: req.id,
      }).catch((err) => logger.error({ err }, 'audit write failed'));
    } else {
      logger.warn({ outcome, result }, 'C2B confirmation not applied');
    }
  } catch (err) {
    logger.error({ err, body: req.body }, 'C2B confirmation handler failed');
  }
}));

router.post('/mpesa/:secret/stk', guard, asyncHandler(async (req, res) => {
  res.status(200).json({ ResultCode: 0, ResultDesc: 'Accepted' });
  try {
    const outcome = parseStkCallback(req.body);
    if (!outcome) {
      logger.warn({ body: req.body }, 'STK callback payload could not be parsed');
      return;
    }
    const result = await applyStkCallback(outcome);
    if (result.handled) {
      AuditLog.create({
        actorName: 'M-Pesa STK',
        action: 'order.stk.callback',
        entity: 'order',
        entityId: null,
        meta: { checkoutRequestId: outcome.checkoutRequestId, resultCode: outcome.resultCode, outcome: result.status },
        ip: req.ip,
        requestId: req.id,
      }).catch((err) => logger.error({ err }, 'audit write failed'));
    } else {
      logger.warn({ outcome, result }, 'STK callback not applied');
    }
  } catch (err) {
    logger.error({ err, body: req.body }, 'STK callback handler failed');
  }
}));

export default router;
