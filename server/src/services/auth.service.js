import bcrypt from 'bcryptjs';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { RefreshSession } from '../models/RefreshSession.js';
import { ApiError } from '../utils/ApiError.js';
import { signAccessToken } from '../middleware/auth.js';

const MAX_FAILED = 5;
const LOCK_MS = 15 * 60_000;
const REUSE_GRACE_MS = 10_000;
// Compared against when the email is unknown so response time doesn't reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

const sha256 = (s) => createHash('sha256').update(s).digest('hex');
export const hashPassword = (pw) => bcrypt.hash(pw, env.BCRYPT_ROUNDS);

async function startSession(user, ctx, family = randomUUID()) {
  const token = randomBytes(48).toString('base64url');
  const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 86400_000);
  await RefreshSession.create({
    user: user._id, tokenHash: sha256(token), family, expiresAt,
    userAgent: ctx.userAgent?.slice(0, 300), ip: ctx.ip, lastUsedAt: new Date(),
  });
  return { refreshToken: token, refreshExpiresAt: expiresAt, accessToken: signAccessToken(user) };
}

export async function login(email, password, ctx) {
  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
  const invalid = new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect');

  if (!user) { await bcrypt.compare(password, DUMMY_HASH); throw invalid; }
  if (user.lockUntil && user.lockUntil > new Date()) {
    const mins = Math.ceil((user.lockUntil - Date.now()) / 60_000);
    throw new ApiError(423, 'ACCOUNT_LOCKED', `Too many failed attempts. Try again in ${mins} minute${mins === 1 ? '' : 's'}.`);
  }
  const match = await bcrypt.compare(password, user.passwordHash);
  if (!match) {
    const failed = (user.failedLogins || 0) + 1;
    const update = failed >= MAX_FAILED ? { failedLogins: 0, lockUntil: new Date(Date.now() + LOCK_MS) } : { failedLogins: failed };
    await User.updateOne({ _id: user._id }, update);
    throw invalid;
  }
  if (user.status !== 'active') throw new ApiError(403, 'ACCOUNT_DISABLED', 'This account has been disabled. Contact your administrator.');

  await User.updateOne({ _id: user._id }, { failedLogins: 0, lockUntil: null, lastLoginAt: new Date() });
  const session = await startSession(user, ctx);
  return { user, ...session };
}

/** Rotate: every refresh token is single-use. Replaying an old one revokes the whole token family. */
export async function refresh(token, ctx) {
  if (!token) throw ApiError.unauthorized();
  const tokenHash = sha256(token);
  const now = new Date();

  const claimed = await RefreshSession.findOneAndUpdate(
    { tokenHash, revokedAt: null, expiresAt: { $gt: now } },
    { $set: { revokedAt: now } },
    { new: false },
  );

  if (!claimed) {
    const old = await RefreshSession.findOne({ tokenHash }).lean();
    if (old?.revokedAt) {
      // A just-rotated token arriving twice is a double-submit (two tabs), not theft.
      if (now - old.revokedAt < REUSE_GRACE_MS) throw new ApiError(401, 'REFRESH_RACE', 'Session is being refreshed. Retry.');
      await RefreshSession.updateMany({ family: old.family, revokedAt: null }, { revokedAt: now });
    }
    throw ApiError.unauthorized('Your session has expired. Sign in again.');
  }

  const user = await User.findById(claimed.user);
  if (!user || user.status !== 'active') throw ApiError.unauthorized('This account is not active');
  const session = await startSession(user, ctx, claimed.family);
  return { user, ...session };
}

export async function logout(token) {
  if (!token) return;
  const s = await RefreshSession.findOne({ tokenHash: sha256(token) }).lean();
  if (s) await RefreshSession.updateMany({ family: s.family, revokedAt: null }, { revokedAt: new Date() });
}

export async function changePassword(userId, currentPassword, newPassword, ctx) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
    throw new ApiError(400, 'INVALID_PASSWORD', 'Current password is incorrect');
  }
  user.passwordHash = await hashPassword(newPassword);
  user.passwordChangedAt = new Date();
  user.mustChangePassword = false;
  await user.save();
  await RefreshSession.updateMany({ user: user._id, revokedAt: null }, { revokedAt: new Date() }); // sign out everywhere
  return { user, ...(await startSession(user, ctx)) };
}

export async function listSessions(userId, currentToken) {
  const currentHash = currentToken ? sha256(currentToken) : null;
  const rows = await RefreshSession.find({ user: userId, revokedAt: null, expiresAt: { $gt: new Date() } })
    .sort({ lastUsedAt: -1 }).lean();
  return rows.map((s) => ({ _id: s._id, userAgent: s.userAgent, ip: s.ip, createdAt: s.createdAt, lastUsedAt: s.lastUsedAt, current: s.tokenHash === currentHash }));
}

export async function revokeSession(userId, sessionId) {
  const s = await RefreshSession.findOne({ _id: sessionId, user: userId });
  if (!s) throw ApiError.notFound('Session not found');
  await RefreshSession.updateMany({ family: s.family, revokedAt: null }, { revokedAt: new Date() });
}

export const revokeAllSessions = (userId) => RefreshSession.updateMany({ user: userId, revokedAt: null }, { revokedAt: new Date() });
