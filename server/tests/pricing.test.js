import { describe, it, expect } from 'vitest';
import { pricePerLitre, amountMinor, computeDeductions } from '../src/services/pricing.service.js';
import { DEFAULT_SETTINGS } from '../src/config/constants.js';

const p = DEFAULT_SETTINGS.pricing;

describe('pricePerLitre', () => {
  it('pays the base price at baseline composition', () => {
    expect(pricePerLitre({ fatPct: 3.5, snfPct: 8.5 }, p)).toBe(45);
  });
  it('rewards higher fat and SNF, and discounts lower', () => {
    expect(pricePerLitre({ fatPct: 4.0, snfPct: 8.5 }, p)).toBe(46);
    expect(pricePerLitre({ fatPct: 3.0, snfPct: 8.0 }, p)).toBe(43.5);
  });
  it('clamps to the configured price band', () => {
    const band = { ...p, minPricePerL: 40, maxPricePerL: 50 };
    expect(pricePerLitre({ fatPct: 9, snfPct: 12 }, band)).toBe(50);
    expect(pricePerLitre({ fatPct: 0, snfPct: 0 }, band)).toBe(40);
  });
  it('falls back to the base price when composition is unknown', () => {
    expect(pricePerLitre({}, p)).toBe(45);
  });
});

describe('amountMinor', () => {
  it('returns whole minor units', () => {
    expect(amountMinor(33.3, 45.5)).toBe(Math.round(33.3 * 45.5 * 100));
    expect(Number.isInteger(amountMinor(12.7, 46.25))).toBe(true);
  });
});

describe('computeDeductions', () => {
  it('caps advance recovery at the configured share of gross', () => {
    const r = computeDeductions(100_000, 400_000, { coopLevyPct: 0, maxAdvanceRecoveryPct: 50 });
    expect(r.totalMinor).toBe(50_000);
    expect(r.netMinor).toBe(50_000);
  });
  it('applies levy and advance together and never goes negative', () => {
    const r = computeDeductions(10_000, 1_000_000, { coopLevyPct: 5, maxAdvanceRecoveryPct: 100 });
    expect(r.deductions.map((d) => d.type)).toEqual(['levy', 'advance']);
    expect(r.netMinor).toBe(0);
  });
  it('deducts nothing when there is no levy or advance', () => {
    expect(computeDeductions(50_000, 0, { coopLevyPct: 0, maxAdvanceRecoveryPct: 50 }).netMinor).toBe(50_000);
  });
});
