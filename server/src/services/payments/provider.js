import { randomBytes } from 'node:crypto';
import { env } from '../../config/env.js';
import {logger} from '../../config/logger.js';
import {ApiError} from '../../utils/ApiError.js';

const mock = {
  async send({ amountMinor }) {
    if (amountMinor <= 0) return { ok: false, error: 'Nothing to pay' };
    return { ok: true, ref: `MOCK-${randomBytes(5).toString('hex').toUpperCase()}` };
  },
};

const MPESA_BASE = {
  sandbox: 'https://sandbox.safaricom.co.ke',
  production: 'https://api.safaricom.co.ke',
};
let cachedToken = {value:null, expiresAt:0};

async function getMpesaToken() {
  if(cachedToken.value && Date.now() < cachedToken.expiresAt - 60_00){
    return cachedToken.value;
  }
  const {MPESA_CONSUMER_KEY, MPESA_CONSUMER_SECRET, MPESA_ENVIRONMENT} = env;
  if(!MPESA_CONSUMER_KEY || !MPESA_CONSUMER_SECRET){
    throw new ApiError(500, 'MPESA_CONFIG_ERROR', 'Missing M-Pesa configuration');
  }
  const basic = Buffer.from(`${MPESA_CONSUMER_KEY}:${MPESA_CONSUMER_SECRET}`).toString('base64');
  const url = `${MPESA_BASE[MPESA_ENVIRONMENT]}/oauth/v1/generate?grant_type=client_credentials`;
  const auth = Buffer.from(`${MPESA_CONSUMER_KEY}:${MPESA_CONSUMER_SECRET}`).toString('base64');
  const res = await fetch(url, { headers: { Authorization: `Basic ${auth}` } });

  if(!res.ok){
    throw new ApiError(500, 'MPESA_AUTH_ERROR', `Failed to get M-Pesa token: ${res.status} ${res.statusText}`);
  }
  const tokenData = await res.json();
  cachedToken = { value: tokenData.access_token, expiresAt: Date.now() + (tokenData.expires_in - 60) * 1000 };
  return cachedToken.value;
}

function normalizePhone(account){
  const digits = String(account || '').replace(/\D/g, '');
  if(digits.startsWith('254') && digits.length === 12) return digits;
  if(digits.startsWith('0') && digits.length === 10) return '254' + digits.slice(1);
  if(digits.startsWith('7') && digits.length === 9) return '254' + digits;
  if(digits.startsWith('1') && digits.length === 10) return '254' + digits; 
  throw new ApiError(400, 'INVALID_PHONE', `Unrecognized Kenyan phone number: ${account}`);
}

const mpesa = {
  isAsync:true,
  async send({account,amountMinor,reference,remarks}) {
    if(amountMinor <= 0)return { ok: false, error: 'Nothing to pay' };
    if(amountMinor % 100 !== 0)return { ok: false, error: 'B2C transactions must be in multiples of 100' };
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
    const res = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal:AbortSignal.timeout(15_000) });
    const tet = await res.text();
    let data;
    try{
      data = JSON.parse(tet);
    }catch(e){
      logger.warn(`Failed to parse M-Pesa response: ${tet}`);
      throw new ApiError(500, 'MPESA_RESPONSE_ERROR', `Failed to parse M-Pesa response: ${tet}`);
    }

    if(!res.ok || data.ResponseCode !== '0'){
      logger.warn(`M-Pesa request failed: ${res.status} ${res.statusText} - ${tet}`);
      throw new ApiError(500, 'MPESA_REQUEST_ERROR', `M-Pesa request failed: ${res.status} ${res.statusText} - ${tet}`);
      return {
        ok: false,
        error: data.errorMessage || data.ResponseDescription || `M-Pesa request failed (${res.status})`,
        code: data.errorCode || res.status,
      };
    }
    return {
        ok: true,
        accepted: true,
        ref: data.ConversationID,
        originatorConversationId: data.OriginatorConversationID,
        ref: data.ConversationID,
    };
  },

  parseResult(body){
    const r = body?.Result;
    if(!r) return {kind:'invalid'};
    const params = Object?.fromEntries(r.ResultParameters?.ResultParameter?.map(p=>[p.Key,p.Value]) || []);
    return{
      kind: 'result',
      conversationId: r.ConversationID,
      originatorConversationId: r.OriginatorConversationID,
      resultCode: Number(r.ResultCode),
      resultDesc: r.ResultDesc,
      receipt: params.TransactionReceipt || null,
      amountMinor: params.TransactionAmount != null ? Math.round(Number(params.TransactionAmount) * 100) : null,
      receiverName: params.ReceiverPartyPublicName || null,
    };
  },

  parseTimeout(body){
    const r = body?.Result;
    if(!r) return {kind:'invalid'};
    return{
      kind: 'timeout',
      conversationId: r.ConversationID,
      originatorConversationId: r.OriginatorConversationID,
      resultCode: Number(r.ResultCode),
      resultDesc: r.ResultDesc,
    };
  },
};

const providers = {mock,mpesa};
const selected = providers[env.PAYMENT_PROVIDER] ||mock;

export const paymentProvider = { mock }[env.PAYMENT_PROVIDER];
export {normalizePhone};