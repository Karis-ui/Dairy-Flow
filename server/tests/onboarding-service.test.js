import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('bcryptjs', () => ({ default: { compare: vi.fn(), hash: vi.fn() } }));
vi.mock('../src/models/Facility.js', () => ({ Facility: { findOne: vi.fn() } }));
vi.mock('../src/models/Farmer.js', () => ({ Farmer: { findOne: vi.fn() } }));
vi.mock('../src/models/Invitation.js', () => ({ Invitation: { create: vi.fn(), exists: vi.fn() } }));
vi.mock('../src/models/RegistrationRequest.js', () => ({ RegistrationRequest: { countDocuments: vi.fn(), exists: vi.fn(), findById: vi.fn() } }));
vi.mock('../src/models/User.js', () => ({ User: { exists: vi.fn() } }));
vi.mock('../src/services/auth.service.js', () => ({ hashPassword: vi.fn() }));
vi.mock('../src/services/notify.service.js', () => ({ sendSms: vi.fn() }));
vi.mock('../src/config/logger.js', () => ({ logger: { error: vi.fn() } }));

const { Facility } = await import('../src/models/Facility.js');
const { Invitation } = await import('../src/models/Invitation.js');
const { RegistrationRequest } = await import('../src/models/RegistrationRequest.js');
const { User } = await import('../src/models/User.js');
const { sendSms } = await import('../src/services/notify.service.js');
const { default: bcrypt } = await import('bcryptjs');
const { createInvitations, verifyRegistration } = await import('../src/services/onboarding.service.js');

describe('createInvitations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Facility.findOne.mockReturnValue({ lean: vi.fn().mockResolvedValue({
      _id: 'facility-1',
      name: 'Kiambu Central',
      type: 'collection_point',
    }) });
    User.exists.mockResolvedValue(false);
    RegistrationRequest.exists.mockResolvedValue(false);
    Invitation.exists.mockResolvedValue(false);
    Invitation.create.mockImplementation(async (values) => ({ ...values, save: vi.fn() }));
    sendSms.mockResolvedValue(true);
  });

  it('scopes a facility manager invitation to their facility and delivers only a hashed-token link', async () => {
    const result = await createInvitations({
      actor: { id: 'manager-1', role: 'facility_manager', facility: 'facility-1' },
      role: 'collection_clerk',
      facility: 'other-facility',
      users: [{ name: 'Jane Wairimu', email: 'jane@example.com', phone: '+254712345678' }],
    });

    expect(Facility.findOne).toHaveBeenCalledWith({
      _id: 'facility-1',
      type: 'collection_point',
      status: 'active',
    });
    expect(Invitation.create).toHaveBeenCalledWith(expect.objectContaining({
      role: 'collection_clerk',
      facility: 'facility-1',
      invitedBy: 'manager-1',
      tokenHash: expect.stringMatching(/^[a-f\d]{64}$/),
    }));
    expect(sendSms).toHaveBeenCalledWith('+254712345678', expect.stringContaining('/accept-invitation?token='));
    expect(result).toEqual([{ name: 'Jane Wairimu', email: 'jane@example.com', status: 'sent' }]);
  });

  it('does not deliver an invitation if the email already has an account', async () => {
    User.exists.mockResolvedValue(true);
    const result = await createInvitations({
      actor: { id: 'manager-1', role: 'facility_manager', facility: 'facility-1' },
      role: 'collection_clerk',
      users: [{ name: 'Jane Wairimu', email: 'jane@example.com', phone: '+254712345678' }],
    });

    expect(sendSms).not.toHaveBeenCalled();
    expect(result[0].status).toBe('skipped');
  });

  it('moves a phone-verified registration into pending approval and clears the OTP hash', async () => {
    const request = {
      status: 'awaiting_verification',
      otpExpiresAt: new Date(Date.now() + 60_000),
      otpHash: 'stored-hash',
      failedOtpAttempts: 0,
      role: 'collection_clerk',
      email: 'jane@example.com',
      save: vi.fn(),
    };
    RegistrationRequest.findById.mockReturnValue({ select: vi.fn().mockResolvedValue(request) });
    User.exists.mockResolvedValue(false);
    bcrypt.compare.mockResolvedValue(true);

    await expect(verifyRegistration('request-1', '123456')).resolves.toEqual({ status: 'pending_approval' });
    expect(request.status).toBe('pending');
    expect(request.otpHash).toBeUndefined();
    expect(request.verifiedAt).toBeInstanceOf(Date);
    expect(request.save).toHaveBeenCalledOnce();
  });
});
