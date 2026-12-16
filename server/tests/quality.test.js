import { describe, it, expect } from 'vitest';
import { evaluateQuality } from '../src/services/quality.service.js';
import { DEFAULT_SETTINGS } from '../src/config/constants.js';

const t = DEFAULT_SETTINGS.quality;

describe('evaluateQuality', () => {
  it('accepts clean milk', () => {
    expect(evaluateQuality({ fatPct: 3.8, snfPct: 8.6, acidityPct: 0.15, temperatureC: 18, antibiotic: 'negative', alcoholTest: 'pass' }, t).result).toBe('accepted');
  });
  it.each([
    [{ antibiotic: 'positive' }, 'antibiotic'],
    [{ alcoholTest: 'fail' }, 'alcohol'],
    [{ adulterationDetected: true }, 'adulteration'],
    [{ acidityPct: 0.25 }, 'acidity'],
  ])('rejects %j', (m, code) => {
    const r = evaluateQuality(m, t);
    expect(r.result).toBe('rejected');
    expect(r.failures.map((f) => f.code)).toContain(code);
  });
  it('flags low fat or warm delivery as conditional, not rejected', () => {
    const r = evaluateQuality({ fatPct: 2.8, temperatureC: 31 }, t);
    expect(r.result).toBe('conditional');
    expect(r.warnings.map((w) => w.code)).toEqual(expect.arrayContaining(['low_fat', 'warm']));
  });
  it('rejection wins over warnings', () => {
    expect(evaluateQuality({ fatPct: 2.0, antibiotic: 'positive' }, t).result).toBe('rejected');
  });
});
