import { Router } from 'express';
import { z } from 'zod';
import { Device } from '../models/Device.js';
import { Tank } from '../models/Tank.js';
import { validate } from '../middleware/validate.js';
import { deviceLimiter } from '../middleware/rateLimit.js';
import { asyncHandler, ok } from '../utils/helpers.js';
import { authenticateDevice } from '../services/device.service.js';
import { recordReading } from '../services/coldchain.service.js';

const router = Router();
const MAX_AGE_MS = 7 * 86400_000;
const MAX_FUTURE_MS = 5 * 60_000;

const body = z.object({
  readings: z.array(z.object({ tempC: z.number().min(-10).max(60), at: z.coerce.date() })).min(1).max(100),
});

/**
 * Loggers POST buffered readings here with `X-Device-Key`. Each reading must carry its own timestamp,
 * so a retried batch is recognised and ignored instead of being counted twice.
 */
router.post('/readings', deviceLimiter, asyncHandler(async (req, _res, next) => {
  req.device = await authenticateDevice(req.headers['x-device-key']);
  next();
}), validate({ body }), asyncHandler(async (req, res) => {
  const tank = await Tank.findById(req.device.tank).select('name facility').lean();
  const now = Date.now();
  const result = { accepted: 0, duplicates: 0, rejected: [] };
  const sorted = [...req.body.readings].sort((a, b) => a.at - b.at);

  for (const r of sorted) {
    const age = now - r.at.getTime();
    if (age > MAX_AGE_MS) { result.rejected.push({ at: r.at, reason: 'older than 7 days' }); continue; }
    if (age < -MAX_FUTURE_MS) { result.rejected.push({ at: r.at, reason: 'timestamp is in the future' }); continue; }
    try {
      await recordReading(tank, { tempC: r.tempC, at: r.at, source: 'sensor' }, null);
      result.accepted++;
    } catch (err) {
      if (err?.code === 11000) result.duplicates++;
      else throw err;
    }
  }
  await Device.updateOne({ _id: req.device._id }, { lastSeenAt: new Date(), lastIp: req.ip, $inc: { readingsCount: result.accepted } });
  ok(res, result);
}));

export default router;
