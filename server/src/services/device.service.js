import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { Device } from '../models/Device.js';
import { ApiError } from '../utils/ApiError.js';

const KEY_RE = /^dtk_([a-f0-9]{8})_([A-Za-z0-9_-]{43})$/;
const sha256 = (s) => createHash('sha256').update(s).digest('hex');

/** Keys look like dtk_<8 hex prefix>_<43 char secret>. Only the SHA-256 of the secret is stored. */
export function generateKey() {
  const prefix = randomBytes(4).toString('hex');
  const secret = randomBytes(32).toString('base64url');
  return { key: `dtk_${prefix}_${secret}`, prefix, hash: sha256(secret) };
}

export function parseKey(raw) {
  const m = KEY_RE.exec(String(raw || '').trim());
  return m ? { prefix: m[1], secret: m[2] } : null;
}

export async function createDevice(tankId, name, actorId) {
  const { key, prefix, hash } = generateKey();
  const device = await Device.create({ tank: tankId, name, keyPrefix: prefix, keyHash: hash, createdBy: actorId });
  const { keyHash: _h, ...safe } = device.toObject();
  return { device: safe, key }; // the key is returned this once and can never be read back
}

const reject = () => new ApiError(401, 'INVALID_DEVICE_KEY', 'Device key is missing, invalid or revoked');

export async function authenticateDevice(raw) {
  const parsed = parseKey(raw);
  if (!parsed) throw reject();
  const device = await Device.findOne({ keyPrefix: parsed.prefix }).select('+keyHash').lean();
  const given = Buffer.from(sha256(parsed.secret));
  const stored = Buffer.from(device?.keyHash || '0'.repeat(64));
  const same = given.length === stored.length && timingSafeEqual(given, stored);
  if (!device || !same || device.status !== 'active') throw reject();
  return device;
}
