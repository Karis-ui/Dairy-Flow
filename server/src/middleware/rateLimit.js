import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

const base = {
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => env.isTest,
  handler: (req, res) =>
    res.status(429).json({
      success: false,
      error: { code: 'RATE_LIMITED', message: 'Too many requests. Please wait a moment and try again.', requestId: req.id },
    }),
};

export const globalLimiter = rateLimit({ ...base, windowMs: 60_000, limit: 600 });
export const authLimiter = rateLimit({ ...base, windowMs: 15 * 60_000, limit: 30 });
export const deviceLimiter = rateLimit({...base,windowMs: 20 * 60_000,limit: 50});
export const sensitiveLimiter = rateLimit({
  ...base,
  windowMs: 60_000,
  limit: 30,
  keyGenerator: (req) => req.user?.id || req.ip,
});
