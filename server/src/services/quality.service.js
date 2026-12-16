import { isNum } from '../utils/helpers.js';

/**
 * Grade a sample against configurable thresholds.
 *  - failures  -> rejected (unsafe or unstable milk)
 *  - warnings  -> conditional (accepted, flagged for follow-up)
 */
export function evaluateQuality(m, t) {
  const failures = [];
  const warnings = [];

  if (m.antibiotic === 'positive') failures.push({ code: 'antibiotic', message: 'Antibiotic residue detected' });
  if (m.alcoholTest === 'fail') failures.push({ code: 'alcohol', message: 'Failed alcohol test (unstable milk)' });
  if (m.adulterationDetected) failures.push({ code: 'adulteration', message: 'Adulteration detected' });
  if (isNum(m.acidityPct) && m.acidityPct > t.maxAcidityPct)
    failures.push({ code: 'acidity', message: `Acidity ${m.acidityPct}% is above the ${t.maxAcidityPct}% limit` });

  if (isNum(m.fatPct) && m.fatPct < t.minFatPct)
    warnings.push({ code: 'low_fat', message: `Fat ${m.fatPct}% is below ${t.minFatPct}%` });
  if (isNum(m.snfPct) && m.snfPct < t.minSnfPct)
    warnings.push({ code: 'low_snf', message: `SNF ${m.snfPct}% is below ${t.minSnfPct}%` });
  if (isNum(m.temperatureC) && m.temperatureC > t.maxIntakeTempC)
    warnings.push({ code: 'warm', message: `Delivered at ${m.temperatureC}°C. Chill promptly` });

  const result = failures.length ? 'rejected' : warnings.length ? 'conditional' : 'accepted';
  return { result, failures, warnings };
}
