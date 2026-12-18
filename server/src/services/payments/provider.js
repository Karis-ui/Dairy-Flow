import { randomBytes } from 'node:crypto';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { ApiError } from '../../utils/ApiError.js';

const mock = {
  async send({ amountMinor }) {
    if (amountMinor <= 0) return { ok: false, error: 'Nothing to pay' };
    return { ok: true, ref: `MOCK-${randomBytes(5).toString('hex').toUpperCase()}` };
  },
  async stkPush() {
    return {
      ok: true,
      accepted: true,
      checkoutRequestId: `MOCK-STK-${randomBytes(4).toString('hex').toUpperCase()}`,
      merchantRequestId: `MOCK-MR-${randomBytes(4).toString('hex').toUpperCase()}`,
      customerMessage: 'Success. Request accepted for processing',
    };
  },
  async stkQuery(checkoutRequestId) {
    return { ok: true, resultCode: 0, resultDesc: 'Mock success', checkoutRequestId };
  },
};

const MPESA_BASE = {
  sandbox: 'https://sandbox.safaricom.co.ke',
  production: 'https://api.safaricom.co.ke',
};
let cachedToken = { value: null, expiresAt: 0 };

async function getMpesaToken() {
  if (cachedToken.value && Date.now() < cachedToken.expiresAt - 60_000) {
    return cachedToken.value;
  }
  const { MPESA_CONSUMER_KEY, MPESA_CONSUMER_SECRET, MPESA_ENVIRONMENT } = env;
  const auth = Buffer.from(`${MPESA_CONSUMER_KEY}:${MPESA_CONSUMER_SECRET}`).toString('base64');
  const url = `${MPESA_BASE[MPESA_ENVIRONMENT]}/oauth/v1/generate?grant_type=client_credentials`;
  const res = await fetch(url, {
    headers: { Authorization: `Basic ${auth}` },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    logger.warn({ status: res.status }, 'M-Pesa token request failed');
    throw new ApiError(502, 'MPESA_AUTH_ERROR', 'Could not authenticate with the payment provider');
  }

  let tokenData;
  try {
    tokenData = await res.json();
  } catch {
    throw new ApiError(502, 'MPESA_RESPONSE_ERROR', 'The payment provider returned an invalid response');
  }
  const expiresIn = Number(tokenData.expires_in);
  if (!tokenData.access_token || !Number.isFinite(expiresIn) || expiresIn <= 0) {
    throw new ApiError(502, 'MPESA_RESPONSE_ERROR', 'The payment provider returned an invalid token');
  }
  cachedToken = { value: tokenData.access_token, expiresAt: Date.now() + expiresIn * 1000 };
  return cachedToken.value;
}

function normalizePhone(account) {
  const digits = String(account || '').replace(/\D/g, '');
  if (digits.startsWith('254') && digits.length === 12) return digits;
  if (digits.startsWith('0') && digits.length === 10) return `254${digits.slice(1)}`;
  if (digits.startsWith('7') && digits.length === 9) return `254${digits}`;
  if (digits.startsWith('1') && digits.length === 10) return `254${digits}`;
  throw new ApiError(400, 'INVALID_PHONE', `Unrecognized Kenyan phone number: ${account}`);
}

function callbackParameters(result) {
  const raw = result.ResultParameters?.ResultParameter;
  const items = Array.isArray(raw) ? raw : raw ? [raw] : [];
  return Object.fromEntries(items.filter((item) => item?.Key).map((item) => [item.Key, item.Value]));
}

function parseCallback(body, kind) {
  const result = body?.Result;
  if (!result || typeof result !== 'object' || !result.ConversationID) return null;
  const params = callbackParameters(result);
  const rawAmount = params.TransactionAmount;
  const amount = rawAmount == null ? null : Number(rawAmount);
  return {
    kind,
    conversationId: String(result.ConversationID),
    originatorConversationId: result.OriginatorConversationID
      ? String(result.OriginatorConversationID)
      : null,
    resultCode: Number(result.ResultCode),
    resultDesc: String(result.ResultDesc || ''),
    receipt: result.TransactionID || params.TransactionReceipt
      ? String(result.TransactionID || params.TransactionReceipt)
      : null,
    amountMinor: amount != null && Number.isFinite(amount) ? Math.round(amount * 100) : null,
    receiverName: params.ReceiverPartyPublicName ? String(params.ReceiverPartyPublicName) : null,
  };
}

export const parseResult = (body) => parseCallback(body, 'result');
export const parseTimeout = (body) => parseCallback(body, 'timeout');

export function parseC2BConfirmation(body) {
  if (!body || typeof body !== 'object' || !body.TransactionID) return null;
  const t = String(body.TransactionTime || '');
  let transTime = null;
  if (t.length === 14) {
    transTime = new Date(
      `${t.slice(0, 4)}-${t.slice(4, 6)}-${t.slice(6, 8)}T${t.slice(8, 10)}:${t.slice(10, 12)}:${t.slice(12, 14)}+03:00`,
    );
  }

  const amount = Number(body.TransactionAmount);
  return {
    kind: 'c2b_confirmation',
    transId: String(body.TransactionID),
    amountMinor: Number.isFinite(amount) ? Math.round(amount * 100) : null,
    billRefNumber: String(body.BillRefNumber || '').trim().toUpperCase() || null,
    msisdn: body.MSISDN ? String(body.MSISDN) : null,
    transTime,
    businessShortCode: body.BusinessShortCode ? String(body.BusinessShortCode) : null,
    payerName: [body.FirstName, body.MiddleName, body.LastName].filter(Boolean).join(' ') || null,
  };
}

function stkPassword(shortCode, passkey, timestamp) {
  return Buffer.from(`${shortCode}${passkey}${timestamp}`).toString('base64');
}

export function parseStkCallback(body) {
  const cb = body?.Body?.stkCallback;
  if (!cb || !cb.CheckoutRequestID) return null;
  const meta = {};
  const items = cb.CallbackMetadata?.Item || [];
  for (const item of items) {
    if (item?.Name) meta[item.Name] = item.Value;
  }

  return {
    kind: 'stk_callback',
    checkoutRequestId: String(cb.CheckoutRequestID),
    merchantRequestId: cb.MerchantRequestID ? String(cb.MerchantRequestID) : null,
    resultCode: Number(cb.ResultCode),
    resultDesc: String(cb.ResultDesc || ''),
    receipt: meta.MpesaReceiptNumber ? String(meta.MpesaReceiptNumber) : null,
    amountMinor: meta.Amount != null ? Math.round(Number(meta.Amount) * 100) : null,
    phone: meta.PhoneNumber ? String(meta.PhoneNumber) : null, // masked in production [citation:4]
    transTime: meta.TransactionDate ? String(meta.TransactionDate) : null,
  };
}

const mpesa = {
  isAsync: true,

  async stkPush({ phone, amountMinor, accountReference, description, callbackUrl }) {
    if (amountMinor <= 0) return { ok: false, error: 'Amount must be positive' };
    if (amountMinor % 100 !== 0) return { ok: false, error: 'STK amounts must be in whole' };

    const token = await getMpesaToken();
    const normalizedPhone = normalizePhone(phone);
    const timestamp = new Date().toISOString().replace(/[-:T.Z]/g, '').slice(0, 14);
    const shortcode = env.MPESA_C2B_SHORTCODE || env.MPESA_SHORTCODE;
    const passkey = env.MPESA_C2B_PASSKEY;
    if (!passkey) return { ok: false, error: 'MPESA_C2B_PASSKEY is not configured' };
    const body = {
      BusinessShortCode: shortcode,
      Password: stkPassword(shortcode, passkey, timestamp),
      Timestamp: timestamp,
      TransactionType: 'CustomerPayBillOnline',
      Amount: amountMinor / 100,
      PartyA: normalizedPhone,
      PartyB: shortcode,
      PhoneNumber: normalizedPhone,
      CallBackURL: callbackUrl,
      AccountReference: (accountReference || '').slice(0, 12),
      TransactionDesc: (description || 'DairyFlow order').slice(0, 13),
    };
    const url = `${MPESA_BASE[env.MPESA_ENVIRONMENT]}/mpesa/stkpush/v1/processrequest`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
    let data;
    try { data = await res.json(); } catch {
      return { ok: false, error: 'Provider returned invalid json format' };
    }
    if (!res.ok || data.ResponseCode !== '0') {
      logger.warn({ status: res.status, code: data.ResponseCode, desc: data.ResponseDescription }, 'STK Push rejected');
      return { ok: false, error: data.errorMessage || data.ResponseDescription || `STK rejected (${res.status})` };
    }
    return {
      ok: true,
      accepted: true,
      checkoutRequestId: data.CheckoutRequestID,
      merchantRequestId: data.MerchantRequestID,
      customerMessage: data.CustomerMessage,
    };
  },

  async stkQuery(checkoutRequestId) {
    const token = await getMpesaToken();
    const timestamp = new Date().toISOString().replace(/[-:T.Z]/g, '').slice(0, 14);
    const shortcode = env.MPESA_C2B_SHORTCODE || env.MPESA_SHORTCODE;
    const passkey = env.MPESA_C2B_PASSKEY;

    const body = {
      BusinessShortCode: shortcode,
      Password: stkPassword(shortcode, passkey, timestamp),
      Timestamp: timestamp,
      CheckoutRequestID: checkoutRequestId,
    };

    const url = `${MPESA_BASE[env.MPESA_ENVIRONMENT]}/mpesa/stkpushquery/v1/query`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });

    let data;
    try { data = await res.json(); } catch {
      return { ok: false, error: 'Provider returned invalid JSON' };
    }

    if (!res.ok) {
      return { ok: false, error: data.errorMessage || `Query failed (${res.status})` };
    }

    return {
      ok: true,
      resultCode: Number(data.ResultCode),
      resultDesc: data.ResultDesc,
      checkoutRequestId,
    };
  },

  async send({ account, amountMinor, reference, remarks }) {
    if (amountMinor <= 0) return { ok: false, error: 'Nothing to pay' };
    if (amountMinor % 100 !== 0) {
      return { ok: false, error: 'B2C transactions must be in multiples of 100' };
    }

    const token = await getMpesaToken();
    const phone = normalizePhone(account);
    const body = {
      OriginatorConversationID: reference,
      InitiatorName: env.MPESA_INITIATOR_NAME,
      SecurityCredential: env.MPESA_SECURITY_CREDENTIAL,
      CommandID: 'BusinessPayment',
      Amount: amountMinor / 100,
      PartyA: env.MPESA_SHORTCODE,
      PartyB: phone,
      Remarks: (remarks || 'DairyTrace payout').slice(0, 100),
      QueueTimeOutURL: env.MPESA_B2C_TIMEOUT_URL,
      ResultURL: env.MPESA_B2C_RESULT_URL,
      Occasion: reference.slice(0, 100),
    };
    const url = `${MPESA_BASE[env.MPESA_ENVIRONMENT]}/mpesa/b2c/v3/paymentrequest`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });

    let data;
    try {
      data = await res.json();
    } catch {
      logger.warn({ status: res.status }, 'M-Pesa payment request returned invalid JSON');
      throw new ApiError(502, 'MPESA_RESPONSE_ERROR', 'The payment provider returned an invalid response');
    }
    if (!res.ok || data.ResponseCode !== '0') {
      logger.warn({ status: res.status, responseCode: data.ResponseCode }, 'M-Pesa payment request failed');
      throw new ApiError(502, 'MPESA_REQUEST_ERROR', 'The payment provider could not accept this payout');
    }
    return {
      ok: true,
      accepted: true,
      ref: data.ConversationID,
      conversationId: data.ConversationID,
      originatorConversationId: data.OriginatorConversationID || reference,
    };
  },
};

const mockStk = {
  isAsync: true,
  async stkPush({ phone, amountMinor, accountReference }) {
    return {
      ok: true,
      accepted: true,
      checkoutRequestId: `MOCK-STK-${randomBytes(4).toString('hex').toUpperCase()}`,
      merchantRequestId: `MOCK-MR-${randomBytes(4).toString('hex').toUpperCase()}`,
      customerMessage: 'Success. Request accepted for processing',
    };
  },
  async stkQuery(checkoutRequestId) {
    return { ok: true, resultCode: 0, resultDesc: 'Mock success', checkoutRequestId };
  },
};

const providers = { mock, mpesa, mockStk };
export const paymentProvider = providers[env.PAYMENT_PROVIDER];
export { normalizePhone };
