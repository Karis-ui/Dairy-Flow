import { describe, it, expect } from 'vitest';
import { cleanObject } from '../src/middleware/sanitize.js';
import { hasPermission } from '../src/services/rbac.service.js';
import { phone, password } from '../src/validators/common.js';
import { PERMISSIONS, ROLE_LIST } from '../src/config/constants.js';

describe('sanitize', () => {
  it('strips operator and dotted keys at any depth', () => {
    const out = cleanObject({ email: { $gt: '' }, a: { 'b.c': 1, ok: 2 }, list: [{ $where: 'x', fine: 1 }] });
    expect(out).toEqual({ email: {}, a: { ok: 2 }, list: [{ fine: 1 }] });
  });
  it('drops prototype-pollution keys', () => {
    const out = cleanObject(JSON.parse('{"__proto__":{"admin":true},"name":"x"}'));
    expect(out).toEqual({ name: 'x' });
    expect({}.admin).toBeUndefined();
  });
});

describe('rbac', () => {
  it('admin can do anything, farmers only self-service', () => {
    expect(hasPermission('admin', 'payments:pay')).toBe(true);
    expect(hasPermission('farmer', 'collections:read')).toBe(false);
    expect(hasPermission('farmer', 'self:read')).toBe(true);
  });
  it('separates cycle creation from approval-only duties', () => {
    expect(hasPermission('finance', 'payments:approve')).toBe(true);
    expect(hasPermission('collection_clerk', 'payments:read')).toBe(false);
    expect(hasPermission('retailer', 'collections:read')).toBe(false);
    expect(hasPermission('retailer', 'orders:create')).toBe(true);
  });
  it('every role has a permission entry', () => {
    for (const r of ROLE_LIST) expect(PERMISSIONS[r]).toBeDefined();
  });
});

describe('validators', () => {
  it('normalises Kenyan phone numbers', () => {
    expect(phone.parse('0712345678')).toBe('+254712345678');
    expect(phone.parse('+254112345678')).toBe('+254112345678');
    expect(phone.parse('254712345678')).toBe('+254712345678');
    expect(phone.safeParse('12345').success).toBe(false);
  });
  it('enforces the password policy', () => {
    expect(password.safeParse('short1A').success).toBe(false);
    expect(password.safeParse('alllowercase123').success).toBe(false);
    expect(password.safeParse('GoodPassw0rdHere').success).toBe(true);
  });
});
