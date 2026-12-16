import { clamp, isNum, round2 } from '../utils/helpers.js';

/** Price per litre (KES) from composition. Pure function: easy to test and to audit. */
export function pricePerLitre({ fatPct, snfPct }, p) {
  let price = p.basePricePerL;
  if (isNum(fatPct)) price += (fatPct - p.fatBaselinePct) * p.fatAdjPerPoint;
  if (isNum(snfPct)) price += (snfPct - p.snfBaselinePct) * p.snfAdjPerPoint;
  return round2(clamp(price, p.minPricePerL, p.maxPricePerL));
}

/** Money is stored as integer minor units (cents) so totals never drift. */
export const amountMinor = (volumeL, pricePerL) => Math.round(volumeL * pricePerL * 100);

/** Deductions for one farmer's cycle. Recovery of advances is capped as a share of gross pay. */
export function computeDeductions(grossMinor, advanceBalanceMinor, p) {
  const levy = Math.round((grossMinor * (p.coopLevyPct || 0)) / 100);
  const maxRecover = Math.floor((grossMinor * (p.maxAdvanceRecoveryPct ?? 50)) / 100);
  const advance = Math.min(advanceBalanceMinor || 0, maxRecover);
  const deductions = [];
  if (levy > 0) deductions.push({ type: 'levy', amountMinor: levy, note: `${p.coopLevyPct}% co-op levy` });
  if (advance > 0) deductions.push({ type: 'advance', amountMinor: advance, note: 'Advance recovery' });
  const total = levy + advance;
  return { deductions, totalMinor: total, netMinor: Math.max(0, grossMinor - total) };
}
