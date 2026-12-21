import { describe, expect, it } from 'vitest';
import { hasPermission } from '../src/services/rbac.service.js';
import { auth, users } from '../src/validators/schemas.js';

const validRegistration = {
  name: 'Jane Wairimu',
  email: 'jane@example.com',
  phone: '0712345678',
  password: 'StrongPass123',
  role: 'collection_clerk',
  facility: '507f1f77bcf86cd799439011',
};

describe('registration access boundaries', () => {
  it('accepts only self-service operational roles, never administrator roles', () => {
    expect(auth.register.safeParse(validRegistration).success).toBe(true);
    expect(auth.register.safeParse({ ...validRegistration, role: 'admin' }).success).toBe(false);
    expect(auth.register.safeParse({ ...validRegistration, role: 'facility_manager' }).success).toBe(false);
  });

  it('accepts a retailer registration with the spaced phone format shown in the form', () => {
    const result = auth.register.safeParse({
      ...validRegistration,
      phone: '0712 345 678',
      role: 'retailer',
    });

    expect(result.success).toBe(true);
    expect(result.data.phone).toBe('+254712345678');
  });

  it('allows facility managers to manage users but not global resources', () => {
    expect(hasPermission('facility_manager', 'users:manage')).toBe(true);
    expect(hasPermission('facility_manager', 'users:read')).toBe(false);
    expect(hasPermission('facility_manager', 'facilities:create')).toBe(false);
    expect(hasPermission('facility_manager', '*')).toBe(false);
  });

  it('prevents invitations from assigning privileged platform roles', () => {
    const invitation = {
      role: 'collection_clerk',
      facility: '507f1f77bcf86cd799439011',
      users: [{ name: 'Jane Wairimu', email: 'jane@example.com', phone: '0712345678' }],
    };
    expect(users.invitations.safeParse(invitation).success).toBe(true);
    expect(users.invitations.safeParse({ ...invitation, role: 'admin' }).success).toBe(false);
    expect(users.invitations.safeParse({ ...invitation, role: 'facility_manager' }).success).toBe(false);
    expect(users.invitations.safeParse({ ...invitation, users: Array(101).fill(invitation.users[0]) }).success).toBe(false);
  });
});
