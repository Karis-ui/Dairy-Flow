import { randomBytes } from 'node:crypto';
import { env } from '../../config/env.js';

/**
 * Payment provider interface: send({ method, account, amountMinor, reference }) -> { ok, ref, error? }
 * `mock` settles instantly and is for development only. Add an M-Pesa B2C adapter here
 * (Daraja API, with result/timeout callbacks) before moving real money.
 */
const mock = {
  async send({ amountMinor }) {
    if (amountMinor <= 0) return { ok: false, error: 'Nothing to pay' };
    return { ok: true, ref: `MOCK-${randomBytes(5).toString('hex').toUpperCase()}` };
  },
};

export const paymentProvider = { mock }[env.PAYMENT_PROVIDER];
