import { Router } from 'express';
import { createHash, timingSafeEqual } from 'node:crypto';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { AuditLog } from '../models/Trace.js';
import { asyncHandler } from '../utils/helpers.js';
import { ApiError } from '../utils/ApiError.js';
import { parseResult, parseTimeout } from '../services/payments/provider.js';
import { applyProviderResult } from '../services/payment.service.js';

const router = Router();
const sha = (s) => createHash('sha256').update(String(s)).digest();
const ACK = { ResultCode: 0, ResultDesc: 'Accepted' };

/**
 * Safaricom does not sign callbacks, so the URL itself carries a long random secret (and, optionally, an IP allow-list).
 * Wrong secret or disallowed IP gets the same 404 as any unknown route.
 */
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
    res.json(ACK); // always acknowledge a well-authenticated callback so Safaricom stops retrying it
  }));
}

export default router;
