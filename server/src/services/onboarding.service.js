import bcrypt from 'bcryptjs';
import { createHash, randomBytes, randomInt } from 'node:crypto';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { ROLE_FACILITY_TYPE, ROLES } from '../config/constants.js';
import { Facility } from '../models/Facility.js';
import { Farmer } from '../models/Farmer.js';
import { Invitation } from '../models/Invitation.js';
import { RegistrationRequest } from '../models/RegistrationRequest.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { logger } from '../config/logger.js';
import { hashPassword } from './auth.service.js';
import { sendSms } from './notify.service.js';

const OTP_LIFETIME_MS = 10 * 60_000;
const OTP_RESEND_WAIT_MS = 60_000;
const OTP_MAX_ATTEMPTS = 5;
const OTP_MAX_SENDS_PER_DAY = 5;
const INVITATION_LIFETIME_MS = 7 * 86400_000;
const sha256 = (value) => createHash('sha256').update(value).digest('hex');
const smsUnavailable = () => new ApiError(503, 'SMS_UNAVAILABLE', 'SMS delivery is unavailable. Please try again later.');

async function getEligibleFacility(role, facilityId) {
  const expectedType = role === ROLES.FARMER ? 'collection_point' : ROLE_FACILITY_TYPE[role];
  if (!expectedType || !facilityId) throw ApiError.badRequest('Choose a valid facility for this role');
  const facility = await Facility.findOne({ _id: facilityId, type: expectedType, status: 'active' }).lean();
  if (!facility) throw ApiError.badRequest('The selected facility is not active or does not support this role');
  return facility;
}

async function deliverOtp(request) {
  const code = String(randomInt(100000, 1_000_000));
  request.otpHash = await bcrypt.hash(code, 10);
  request.otpExpiresAt = new Date(Date.now() + OTP_LIFETIME_MS);
  request.otpSentAt = new Date();
  request.failedOtpAttempts = 0;
  await request.save();
  const sent = await sendSms(request.phone, `Your DairyFlow verification code is ${code}. It expires in 10 minutes.`);
  if (!sent) {
    request.status = 'expired';
    request.otpHash = undefined;
    await request.save();
    throw smsUnavailable();
  }
}

async function enforceOtpSendLimit(phone) {
  const since = new Date(Date.now() - 24 * 60 * 60_000);
  if (await RegistrationRequest.countDocuments({ phone, otpSentAt: { $gte: since } }) >= OTP_MAX_SENDS_PER_DAY) {
    throw new ApiError(429, 'OTP_DAILY_LIMIT', 'Too many verification messages were requested. Try again tomorrow.');
  }
}

export async function beginRegistration(input) {
  if (await User.exists({ email: input.email })) throw ApiError.conflict('An account already uses this email. Sign in or contact your facility manager.');
  if (input.role === ROLES.FARMER) {
    if (input.facility) throw ApiError.badRequest('Farmer registrations are linked to an existing farmer profile by phone');
  } else {
    await getEligibleFacility(input.role, input.facility);
  }

  let request = await RegistrationRequest.findOne({ email: input.email });
  if (request && ['awaiting_verification', 'pending'].includes(request.status)) {
    if (request.status === 'pending' || request.otpExpiresAt > new Date()) {
      throw ApiError.conflict('A registration request for this email is already in progress.');
    }
  }
  await enforceOtpSendLimit(input.phone);

  const passwordHash = await hashPassword(input.password);
  if (request) {
    Object.assign(request, {
      name: input.name,
      email: input.email,
      phone: input.phone,
      passwordHash,
      role: input.role,
      facility: input.facility,
      farmer: undefined,
      status: 'awaiting_verification',
      otpHash: undefined,
      otpExpiresAt: undefined,
      otpSentAt: undefined,
      failedOtpAttempts: 0,
      verifiedAt: undefined,
      reviewedBy: undefined,
      reviewedAt: undefined,
    });
  } else {
    request = new RegistrationRequest({
      name: input.name,
      email: input.email,
      phone: input.phone,
      passwordHash,
      role: input.role,
      facility: input.facility,
    });
  }
  await deliverOtp(request);
  return { registrationId: String(request._id), status: 'verification_required' };
}

export async function resendRegistrationCode(registrationId) {
  const request = await RegistrationRequest.findById(registrationId);
  if (!request || request.status !== 'awaiting_verification') {
    throw ApiError.notFound('Registration request not found or no longer awaiting verification');
  }
  if (request.otpSentAt && Date.now() - request.otpSentAt.getTime() < OTP_RESEND_WAIT_MS) {
    throw new ApiError(429, 'OTP_COOLDOWN', 'Wait one minute before requesting another code.');
  }
  await enforceOtpSendLimit(request.phone);
  await deliverOtp(request);
  return { sent: true };
}

export async function verifyRegistration(registrationId, code) {
  const request = await RegistrationRequest.findById(registrationId).select('+otpHash +passwordHash');
  if (!request || request.status !== 'awaiting_verification') {
    throw ApiError.notFound('Registration request not found or no longer awaiting verification');
  }
  if (!request.otpExpiresAt || request.otpExpiresAt <= new Date() || !request.otpHash) {
    throw ApiError.badRequest('The verification code expired. Request a new code.');
  }
  if (request.failedOtpAttempts >= OTP_MAX_ATTEMPTS) {
    request.status = 'expired';
    request.otpHash = undefined;
    await request.save();
    throw ApiError.badRequest('Too many incorrect codes. Start registration again.');
  }
  if (!(await bcrypt.compare(code, request.otpHash))) {
    request.failedOtpAttempts += 1;
    if (request.failedOtpAttempts >= OTP_MAX_ATTEMPTS) {
      request.status = 'expired';
      request.otpHash = undefined;
    }
    await request.save();
    throw ApiError.badRequest('The verification code is incorrect.');
  }
  if (await User.exists({ email: request.email })) {
    request.status = 'expired';
    request.otpHash = undefined;
    await request.save();
    throw ApiError.conflict('An account already uses this email. Sign in or contact your facility manager.');
  }

  if (request.role === ROLES.FARMER) {
    const farmer = await Farmer.findOne({ phone: request.phone, status: 'active' });
    if (!farmer?.collectionPoint) {
      throw ApiError.notFound('No active farmer profile matches this phone number. Ask your collection point to register your farmer profile first.');
    }
    const facility = await Facility.findOne({ _id: farmer.collectionPoint, type: 'collection_point', status: 'active' });
    if (!facility) throw ApiError.badRequest('Your farmer profile is not linked to an active collection point.');
    request.farmer = farmer._id;
    request.facility = facility._id;
  }

  request.status = 'pending';
  request.verifiedAt = new Date();
  request.otpHash = undefined;
  await request.save();
  return { status: 'pending_approval' };
}

export async function listRegistrationRequests(filter = {}) {
  return RegistrationRequest.find({ status: 'pending', ...filter })
    .sort({ createdAt: 1 })
    .populate('facility', 'name code type')
    .populate('farmer', 'name memberNo phone')
    .select('-passwordHash -otpHash')
    .lean();
}

export async function reviewRegistration(registrationId, reviewerId, decision, facilityId) {
  const session = await mongoose.startSession();
  let user;
  let recipientPhone;
  try {
    await session.withTransaction(async () => {
      const request = await RegistrationRequest.findOne({ _id: registrationId, status: 'pending' })
        .select('+passwordHash')
        .session(session);
      if (!request) throw ApiError.notFound('Pending registration request not found');
      if (facilityId && String(request.facility) !== String(facilityId)) throw ApiError.forbidden();
      recipientPhone = request.phone;

      if (decision === 'approve') {
        if (request.farmer && await User.exists({ farmer: request.farmer, status: 'active' }).session(session)) {
          throw ApiError.conflict('This farmer profile already has an active account.');
        }
        const [created] = await User.create([{
          name: request.name,
          email: request.email,
          phone: request.phone,
          passwordHash: request.passwordHash,
          role: request.role,
          facility: request.facility,
          farmer: request.farmer,
          status: 'active',
        }], { session });
        user = created;
        request.status = 'approved';
      } else {
        request.status = 'rejected';
      }
      request.reviewedBy = reviewerId;
      request.reviewedAt = new Date();
      await request.save({ session });
    });
  } finally {
    await session.endSession();
  }

  const message = decision === 'approve'
    ? 'Your DairyFlow access request was approved. You can now sign in.'
    : 'Your DairyFlow access request was declined. Contact your facility manager for help.';
  const notificationSent = await sendSms(recipientPhone, message);
  return { user, notificationSent };
}

export async function createInvitations({ actor, role, facility: facilityId, users }) {
  const scopedFacilityId = actor.role === ROLES.FACILITY_MANAGER ? actor.facility : facilityId;
  const facility = await getEligibleFacility(role, scopedFacilityId);
  if (actor.role === ROLES.FACILITY_MANAGER && String(facility._id) !== String(actor.facility)) {
    throw ApiError.forbidden('You can only invite users to your own facility');
  }

  const seen = new Set();
  async function createInvitation(person) {
    if (seen.has(person.email)) {
      return { name: person.name, email: person.email, status: 'skipped', reason: 'This email appears more than once in the invitation list.' };
    }
    seen.add(person.email);
    if (await User.exists({ email: person.email })) {
      return { name: person.name, email: person.email, status: 'skipped', reason: 'An account already uses this email.' };
    }
    if (await RegistrationRequest.exists({ email: person.email, status: 'pending' })) {
      return { name: person.name, email: person.email, status: 'skipped', reason: 'This person already has a pending access request.' };
    }
    if (await Invitation.exists({ email: person.email, status: 'pending', expiresAt: { $gt: new Date() } })) {
      return { name: person.name, email: person.email, status: 'skipped', reason: 'A valid invitation has already been sent to this email.' };
    }

    let farmer;
    if (role === ROLES.FARMER) {
      farmer = await Farmer.findOne({ phone: person.phone, collectionPoint: facility._id, status: 'active' }).select('_id').lean();
      if (!farmer) {
        return { name: person.name, email: person.email, status: 'skipped', reason: 'No active farmer profile matches this phone at the selected collection point.' };
      }
      if (seen.has(String(farmer._id))) {
        return { name: person.name, email: person.email, status: 'skipped', reason: 'This farmer appears more than once in the invitation list.' };
      }
      seen.add(String(farmer._id));
      if (await User.exists({ farmer: farmer._id, status: 'active' })) {
        return { name: person.name, email: person.email, status: 'skipped', reason: 'This farmer profile already has an active account.' };
      }
      if (await Invitation.exists({ farmer: farmer._id, status: 'pending', expiresAt: { $gt: new Date() } })) {
        return { name: person.name, email: person.email, status: 'skipped', reason: 'A valid invitation has already been sent for this farmer profile.' };
      }
    }

    const token = randomBytes(32).toString('base64url');
    const invitation = await Invitation.create({
      ...person,
      role,
      facility: facility._id,
      farmer: farmer?._id,
      tokenHash: sha256(token),
      expiresAt: new Date(Date.now() + INVITATION_LIFETIME_MS),
      invitedBy: actor.id,
    });
    const inviteUrl = new URL('/accept-invitation', env.clientOrigins[0]);
    inviteUrl.searchParams.set('token', token);
    const sent = await sendSms(
      person.phone,
      `DairyFlow invitation for ${facility.name}. Set up your account within 7 days: ${inviteUrl.toString()}`,
    );
    if (!sent) {
      invitation.status = 'delivery_failed';
      await invitation.save();
      return { name: person.name, email: person.email, status: 'delivery_failed', reason: 'SMS delivery failed. Please retry this invitation.' };
    }
    return { name: person.name, email: person.email, status: 'sent' };
  }

  const results = [];
  for (let index = 0; index < users.length; index += 10) {
    const batch = users.slice(index, index + 10);
    const outcomes = await Promise.allSettled(batch.map(createInvitation));
    outcomes.forEach((outcome, offset) => {
      if (outcome.status === 'fulfilled') {
        results.push(outcome.value);
      } else {
        const person = batch[offset];
        logger.error({ err: outcome.reason, email: person.email }, 'Invitation processing failed');
        results.push({ name: person.name, email: person.email, status: 'failed', reason: 'Could not process this invitation. Please retry.' });
      }
    });
  }
  return results;
}

export async function getInvitation(token) {
  const invitation = await Invitation.findOne({
    tokenHash: sha256(token),
    status: 'pending',
    expiresAt: { $gt: new Date() },
  }).populate('facility', 'name code type').lean();
  if (!invitation) throw ApiError.notFound('This invitation is invalid, expired, or already used.');
  return {
    name: invitation.name,
    email: invitation.email,
    phone: invitation.phone,
    role: invitation.role,
    facility: invitation.facility,
    expiresAt: invitation.expiresAt,
  };
}

export async function acceptInvitation(token, password) {
  const tokenHash = sha256(token);
  const existingInvitation = await Invitation.exists({
    tokenHash,
    status: 'pending',
    expiresAt: { $gt: new Date() },
  });
  if (!existingInvitation) throw ApiError.notFound('This invitation is invalid, expired, or already used.');
  const passwordHash = await hashPassword(password);
  const session = await mongoose.startSession();
  let user;
  try {
    await session.withTransaction(async () => {
      const invitation = await Invitation.findOne({
        tokenHash,
        status: 'pending',
        expiresAt: { $gt: new Date() },
      }).session(session);
      if (!invitation) throw ApiError.notFound('This invitation is invalid, expired, or already used.');
      if (await User.exists({ email: invitation.email }).session(session)) {
        throw ApiError.conflict('An account already uses this email. Sign in or contact your facility manager.');
      }
      if (invitation.farmer && await User.exists({ farmer: invitation.farmer, status: 'active' }).session(session)) {
        throw ApiError.conflict('This farmer profile already has an active account.');
      }
      const [created] = await User.create([{
        name: invitation.name,
        email: invitation.email,
        phone: invitation.phone,
        passwordHash,
        role: invitation.role,
        facility: invitation.facility,
        farmer: invitation.farmer,
        status: 'active',
      }], { session });
      user = created;
      invitation.status = 'accepted';
      invitation.acceptedAt = new Date();
      await invitation.save({ session });
    });
  } finally {
    await session.endSession();
  }
  return { activated: true, email: user.email };
}
