import { describe, it, expect } from 'vitest';
import { canonical, computeHash, verifyEvents, redactJourney } from '../src/services/trace.service.js';

function chain(n) {
  const events = [];
  let prev = '';
  for (let i = 1; i <= n; i++) {
    const e = { subjectCode: 'LOT-261215-0001', seq: i, type: i === 1 ? 'collected' : 'dispatched', at: new Date(2026, 11, 15, i), facility: 'f1', actor: 'u1', data: { volumeL: 10 * i }, prevHash: prev };
    e.hash = computeHash(e);
    events.push(e);
    prev = e.hash;
  }
  return events;
}

describe('trace hash chain', () => {
  it('canonical() ignores key order', () => {
    expect(canonical({ b: 1, a: { d: 2, c: 3 } })).toBe(canonical({ a: { c: 3, d: 2 }, b: 1 }));
  });
  it('verifies an untouched chain', () => {
    expect(verifyEvents(chain(5))).toEqual({ valid: true, checked: 5 });
  });
  it('detects an edited event', () => {
    const c = chain(4);
    c[1].data = { volumeL: 999 };
    expect(verifyEvents(c)).toMatchObject({ valid: false, brokenAtSeq: 2 });
  });
  it('detects a removed event', () => {
    const c = chain(4);
    c.splice(1, 1);
    expect(verifyEvents(c).valid).toBe(false);
  });
  it('detects re-ordering', () => {
    const c = chain(3);
    [c[1], c[2]] = [c[2], c[1]];
    expect(verifyEvents(c).valid).toBe(false);
  });
});

describe('redactJourney', () => {
  const journey = () => ({
    kind: 'lot',
    lot: { code: 'L', pricePerL: 46, amountMinor: 1000, paymentStatus: 'paid' },
    trail: { integrity: { valid: true }, events: [
      { type: 'accepted', data: { pricePerL: 46, volumeL: 10 } }, { type: 'paid', data: { cycle: 'PC-1' } }, { type: 'dispatched', data: { volumeL: 10 } },
    ] },
  });
  it('hides prices and payment events from operational roles', () => {
    const r = redactJourney(journey(), 'retailer');
    expect(r.lot.pricePerL).toBeUndefined();
    expect(r.trail.events.map((e) => e.type)).toEqual(['accepted', 'dispatched']);
    expect(r.trail.events[0].data).toEqual({ volumeL: 10 });
    expect(r.trail.integrity.valid).toBe(true);
  });
  it('leaves everything for finance and admin', () => {
    expect(redactJourney(journey(), 'finance').trail.events).toHaveLength(3);
    expect(redactJourney(journey(), 'admin').lot.pricePerL).toBe(46);
  });
});
