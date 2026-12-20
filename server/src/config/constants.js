export const ROLES = Object.freeze({
  ADMIN: 'admin',
  FINANCE: 'finance',
  CLERK: 'collection_clerk',
  CHILLING: 'chilling_manager',
  INSPECTOR: 'inspector',
  PROCESSOR: 'processor',
  RETAILER: 'retailer',
  FARMER: 'farmer',
  FACILITY_MANAGER: 'facility_manager',
});
export const ROLE_LIST = Object.values(ROLES);
export const SELF_SERVICE_ROLES = Object.freeze([
  ROLES.CLERK,
  ROLES.CHILLING,
  ROLES.PROCESSOR,
  ROLES.RETAILER,
  ROLES.FARMER,
]);

export const FACILITY_TYPES = ['collection_point', 'chilling_center', 'processor', 'retailer'];

// Which facility type each facility-bound role operates in.
export const ROLE_FACILITY_TYPE = {
  [ROLES.CLERK]: 'collection_point',
  [ROLES.CHILLING]: 'chilling_center',
  [ROLES.PROCESSOR]: 'processor',
  [ROLES.RETAILER]: 'retailer',
};

/**
 * Permission matrix. 'resource:action'. '*' = everything, 'resource:*' = every action on a resource.
 * Keep this the single source of truth: routes only reference permissions, never role names.
 */
export const PERMISSIONS = {
  [ROLES.ADMIN]: ['*'],
  [ROLES.FACILITY_MANAGER]: ['users:manage'],
  [ROLES.FINANCE]: [
    'dashboard:read', 'farmers:read', 'collections:read', 'quality:read', 'trace:read',
    'payments:read', 'payments:create', 'payments:submit', 'payments:approve', 'payments:pay',
    'alerts:read', 'facilities:read',
  ],
  [ROLES.CLERK]: [
    'dashboard:read', 'farmers:read', 'farmers:create', 'collections:read', 'collections:create',
    'quality:read', 'quality:create', 'transfers:read', 'transfers:create', 'trace:read',
    'alerts:read', 'facilities:read', 'stock:read',
  ],
  [ROLES.CHILLING]: [
    'dashboard:read', 'collections:read', 'quality:read', 'quality:create', 'tanks:read', 'tanks:write',
    'transfers:read', 'transfers:create', 'transfers:receive', 'trace:read', 'alerts:read', 'alerts:ack',
    'facilities:read', 'stock:read',
  ],
  [ROLES.INSPECTOR]: [
    'dashboard:read', 'farmers:read', 'collections:read', 'quality:read', 'quality:create', 'tanks:read',
    'transfers:read', 'trace:read', 'alerts:read', 'alerts:ack', 'facilities:read', 'stock:read',
  ],
  [ROLES.PROCESSOR]: [
    'dashboard:read', 'quality:read', 'quality:create', 'transfers:read', 'transfers:receive',
    'processing:read', 'processing:write', 'orders:read', 'orders:fulfil', 'products:read',
    'trace:read', 'alerts:read', 'facilities:read', 'stock:read', 'tanks:read',
  ],
  [ROLES.RETAILER]: [
    'dashboard:read', 'orders:read', 'orders:create', 'orders:receive', 'products:read', 'trace:read',
    'facilities:read',
  ],
  [ROLES.FARMER]: ['self:read'],
};

export const PRODUCT_TYPES = [
  'pasteurized_milk', 'uht_milk', 'yoghurt', 'cheese', 'butter', 'ghee',
];

export const DEFAULT_SETTINGS = {
  key: 'default',
  currency: 'KES',
  pricing: {
    basePricePerL: 45,
    fatBaselinePct: 3.5,
    fatAdjPerPoint: 2,
    snfBaselinePct: 8.5,
    snfAdjPerPoint: 1,
    minPricePerL: 30,
    maxPricePerL: 70,
    coopLevyPct: 0,
    maxAdvanceRecoveryPct: 50,
  },
  // Defaults for review. Align with KDB / KEBS requirements applicable to your operation.
  quality: {
    minFatPct: 3.0,
    minSnfPct: 8.0,
    maxAcidityPct: 0.18,
    maxIntakeTempC: 25,
  },
  coldChain: {
    targetMaxC: 4,
    alertMaxC: 6,
    criticalMaxC: 8,
  },
};
