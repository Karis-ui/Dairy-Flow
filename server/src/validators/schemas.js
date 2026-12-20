import { z } from 'zod';
import { FACILITY_TYPES, PRODUCT_TYPES, ROLE_LIST, date, email, litres, objectId, password, pct, phone } from './common.js';
import { SELF_SERVICE_ROLES } from '../config/constants.js';

const stockItem = z.object({ lot: objectId, tank: objectId.nullish(), volumeL: litres });

export const auth = {
  login: z.object({ email, password: z.string().min(1).max(128) }),
  register: z.object({
    name: z.string().trim().min(2).max(120),
    email,
    phone,
    password,
    role: z.enum(SELF_SERVICE_ROLES),
    facility: objectId.optional(),
  }),
  verifyRegistration: z.object({ registrationId: objectId, code: z.string().regex(/^\d{6}$/) }),
  resendRegistrationCode: z.object({ registrationId: objectId }),
  invitationToken: z.object({ token: z.string().min(40).max(128) }),
  acceptInvitation: z.object({ token: z.string().min(40).max(128), password }),
  changePassword: z.object({ currentPassword: z.string().min(1).max(128), newPassword: password }),
  preferences: z.object({ locale: z.enum(['en', 'sw']) }),
};

export const users = {
  create: z.object({
    name: z.string().trim().min(2).max(120), email, phone: phone.optional(), role: z.enum(ROLE_LIST),
    facility: objectId.optional(), farmer: objectId.optional(),
  }),
  invitations: z.object({
    role: z.enum(SELF_SERVICE_ROLES),
    facility: objectId.optional(),
    users: z.array(z.object({
      name: z.string().trim().min(2).max(120),
      email,
      phone,
    })).min(1).max(100),
  }),
  update: z.object({
    name: z.string().trim().min(2).max(120).optional(), phone: phone.optional(), role: z.enum(ROLE_LIST).optional(),
    facility: objectId.nullish(), status: z.enum(['active', 'disabled']).optional(),
  }),
};

export const farmers = {
  create: z.object({
    name: z.string().trim().min(2).max(120), phone,
    location: z.object({ county: z.string().max(60).optional(), ward: z.string().max(60).optional(), village: z.string().max(60).optional() }).optional(),
    herdSize: z.number().int().min(0).max(5000).optional(), collectionPoint: objectId.optional(),
    payment: z.object({ method: z.enum(['mpesa', 'bank']), account: z.string().trim().max(40).optional() }).optional(),
  }),
  update: z.object({
    name: z.string().trim().min(2).max(120).optional(), phone: phone.optional(),
    location: z.object({ county: z.string().max(60).optional(), ward: z.string().max(60).optional(), village: z.string().max(60).optional() }).optional(),
    herdSize: z.number().int().min(0).max(5000).optional(), collectionPoint: objectId.nullish(),
    payment: z.object({ method: z.enum(['mpesa', 'bank']), account: z.string().trim().max(40).optional() }).optional(),
    status: z.enum(['active', 'suspended']).optional(),
    advanceBalanceMinor: z.number().int().min(0).max(100_000_000).optional(),
  }),
};

export const facilities = {
  create: z.object({
    code: z.string().trim().min(2).max(20), name: z.string().trim().min(2).max(120), type: z.enum(FACILITY_TYPES),
    location: z.object({ county: z.string().max(60).optional(), address: z.string().max(160).optional(), lat: z.number().min(-90).max(90).optional(), lng: z.number().min(-180).max(180).optional() }).optional(),
    capacityL: z.number().min(0).optional(), contact: z.object({ name: z.string().max(80).optional(), phone: phone.optional() }).optional(),
  }),
  update: z.object({ name: z.string().trim().min(2).max(120).optional(), status: z.enum(['active', 'inactive']).optional(), capacityL: z.number().min(0).optional(), contact: z.object({ name: z.string().max(80).optional(), phone: phone.optional() }).optional() }),
};

export const measurements = z.object({
  fatPct: pct(15).optional(), snfPct: pct(15).optional(), proteinPct: pct(10).optional(),
  acidityPct: z.number().min(0).max(1).optional(), temperatureC: z.number().min(-5).max(60).optional(),
  alcoholTest: z.enum(['pass', 'fail']).optional(), antibiotic: z.enum(['negative', 'positive']).optional(),
  adulterationDetected: z.boolean().optional(), notes: z.string().max(500).optional(),
});

export const collection = z.object({
  farmerId: objectId, facilityId: objectId, volumeL: litres, session: z.enum(['morning', 'evening']),
  collectedAt: date.optional(), temperatureC: z.number().min(-5).max(60).optional(),
  clientRef: z.string().max(64).optional(), test: measurements.optional(),
});
export const collectionSync = z.object({ items: z.array(collection).min(1).max(50) });

export const quality = {
  create: z.object({ lot: objectId, stage: z.enum(['intake', 'chilling', 'processing', 'lab']).default('intake'), measurements }),
};

export const tanks = {
  create: z.object({ facility: objectId, name: z.string().trim().min(1).max(60), capacityL: z.number().min(1).max(200000) }),
  reading: z.object({ tempC: z.number().min(-10).max(60), at: date.optional() }),
};

export const transfers = {
  create: z.object({
    from: objectId, to: objectId, items: z.array(stockItem).min(1).max(100),
    vehicle: z.string().trim().max(20).optional(), driver: z.string().trim().max(80).optional(),
    dispatchTempC: z.number().min(-5).max(60).optional(), notes: z.string().max(500).optional(),
  }),
  receive: z.object({ receivedVolumeL: z.number().min(0).max(100000), toTank: objectId.nullish(), receiveTempC: z.number().min(-5).max(60).optional(), notes: z.string().max(500).optional() }),
};

export const processing = {
  start: z.object({
    facility: objectId, inputs: z.array(stockItem).min(1).max(100), product: z.enum(PRODUCT_TYPES),
    process: z.object({ pasteurisationTempC: z.number().min(60).max(150).optional(), holdSeconds: z.number().min(0).max(7200).optional() }).optional(),
  }),
  complete: z.object({
    outputs: z.array(z.object({ quantity: z.number().positive().max(1_000_000), unit: z.enum(['L', 'kg', 'packs']), priceMinor:z.number().int().min(0), shelfLifeDays: z.number().int().min(1).max(730) })).min(1).max(10),
  }),
};

export const orders = {
  create: z.object({
    processor: objectId, notes: z.string().max(500).optional(),
    items: z.array(z.object({ product: z.enum(PRODUCT_TYPES), quantity: z.number().positive().max(1_000_000), unit: z.enum(['L', 'kg', 'packs']) })).min(1).max(20),
  }),
};

export const payments = {
  cycle: z.object({ periodStart: date, periodEnd: date, notes: z.string().max(500).optional() }),
};

export const settings = z.object({
  pricing: z.object({
    basePricePerL: z.number().min(0).max(500), fatBaselinePct: z.number().min(0).max(10), fatAdjPerPoint: z.number().min(0).max(100),
    snfBaselinePct: z.number().min(0).max(15), snfAdjPerPoint: z.number().min(0).max(100), minPricePerL: z.number().min(0).max(500),
    maxPricePerL: z.number().min(0).max(500), coopLevyPct: z.number().min(0).max(25), maxAdvanceRecoveryPct: z.number().min(0).max(100),
  }).refine((p) => p.minPricePerL <= p.maxPricePerL, 'Minimum price must not exceed maximum price'),
  quality: z.object({ minFatPct: z.number().min(0).max(10), minSnfPct: z.number().min(0).max(15), maxAcidityPct: z.number().min(0).max(1), maxIntakeTempC: z.number().min(0).max(60) }),
  coldChain: z.object({ targetMaxC: z.number().min(-5).max(20), alertMaxC: z.number().min(-5).max(30), criticalMaxC: z.number().min(-5).max(40) })
    .refine((c) => c.targetMaxC <= c.alertMaxC && c.alertMaxC <= c.criticalMaxC, 'Temperature limits must rise: target, alert, critical'),
});
