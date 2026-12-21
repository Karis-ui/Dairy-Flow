import { z } from 'zod';
import { FACILITY_TYPES, PRODUCT_TYPES, ROLE_LIST } from '../config/constants.js';

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
export const idParam = z.object({ id: objectId });
const round1 = (n) => Math.round(n * 10) / 10;

export const litres = z.number({ invalid_type_error: 'Enter a number' }).positive('Must be more than 0').max(50000, 'That volume is too large').transform(round1);
export const pct = (max = 15) => z.number().min(0).max(max);
export const date = z.coerce.date();

/** Kenyan mobile numbers: 07xx, 01xx, +2547xx, 2547xx, stored as +254XXXXXXXXX. */
export const phone = z.string().trim().regex(/^(\+?254[ -]?|0)[17](?:[ -]?\d){8}$/, 'Enter a valid Kenyan mobile number')
  .transform((v) => `+254${v.replace(/[ -]/g, '').replace(/^(\+?254|0)/, '')}`);

export const email = z.string().trim().toLowerCase().email('Enter a valid email address').max(160);

export const password = z.string().min(10, 'Use at least 10 characters').max(128)
  .refine((v) => /[a-z]/.test(v) && /[A-Z]/.test(v) && /\d/.test(v), 'Include upper case, lower case and a number');

export const listQuery = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  q: z.string().trim().max(80).optional(),
  from: z.string().optional(),
  to: z.string().optional(),
}).passthrough();

export { FACILITY_TYPES, PRODUCT_TYPES, ROLE_LIST };
