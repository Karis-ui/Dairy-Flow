import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

/** SMS adapter. `console` logs only; `africastalking` calls the live API. */
export async function sendSms(to, message) {
  try {
    if (env.SMS_PROVIDER === 'africastalking') {
      if (!env.AT_API_KEY || !env.AT_USERNAME) throw new Error('Africa\'s Talking credentials missing');
      const body = new URLSearchParams({ username: env.AT_USERNAME, to, message });
      if (env.AT_SENDER_ID) body.set('from', env.AT_SENDER_ID);
      const res = await fetch('https://api.africastalking.com/version1/messaging', {
        method: 'POST',
        headers: { apiKey: env.AT_API_KEY, 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
        body,
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) throw new Error(`SMS provider responded ${res.status}`);
      return true;
    }
    if (env.isProd) {
      logger.warn({ to: `${to.slice(0, 4)}***` }, 'SMS delivery unavailable with console provider in production');
      return false;
    }
    logger.info({ to: `${to.slice(0, 4)}***`, message }, 'SMS (console provider)');
    return true;
  } catch (err) {
    logger.error({ err: err.message }, 'SMS failed');
    return false;
  }
}
