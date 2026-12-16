import { Lot } from '../models/Lot.js';
import { LotStock } from '../models/LotStock.js';
import { Farmer } from '../models/Farmer.js';
import { Facility } from '../models/Facility.js';
import { QualityTest } from '../models/QualityTest.js';
import { Alert } from '../models/Trace.js';
import { codes } from '../models/Counter.js';
import { getSettings } from '../models/Settings.js';
import { putStock } from './stock.service.js';
import { recordEvent } from './trace.service.js';
import { evaluateQuality } from './quality.service.js';
import { amountMinor, pricePerLitre } from './pricing.service.js';
import { ApiError } from '../utils/ApiError.js';

const ADMIN_LIKE = ['admin'];

/** Record a quality test; an intake test also prices the lot and accepts / rejects it. */
export async function applyQualityTest(lot, measurements, actor, stage = 'intake', facilityId) {
  const settings = await getSettings();
  const { result, failures, warnings } = evaluateQuality(measurements, settings.quality);

  if (stage === 'intake' && lot.status !== 'pending_test') {
    throw ApiError.conflict('This lot already has an intake result. Record a lab retest instead.');
  }

  const test = await QualityTest.create({
    lot: lot._id, facility: facilityId || lot.facility, tester: actor.id, stage, measurements,
    result, failures, warnings, testedAt: new Date(),
  });

  const base = { subjectType: 'lot', subjectCode: lot.code, facility: facilityId || lot.facility, actor: actor.id };
  await recordEvent({ ...base, type: 'tested', data: { stage, result, fatPct: measurements.fatPct ?? null, snfPct: measurements.snfPct ?? null } });

  if (stage === 'intake') {
    if (result === 'rejected') {
      await Lot.updateOne({ _id: lot._id }, { status: 'rejected', amountMinor: 0, fatPct: measurements.fatPct, snfPct: measurements.snfPct });
      await LotStock.deleteMany({ lot: lot._id });
      await recordEvent({ ...base, type: 'rejected', data: { reasons: failures.map((f) => f.code) } });
    } else {
      const pricePerL = pricePerLitre({ fatPct: measurements.fatPct, snfPct: measurements.snfPct }, settings.pricing);
      await Lot.updateOne({ _id: lot._id }, {
        status: result, fatPct: measurements.fatPct, snfPct: measurements.snfPct, pricePerL, amountMinor: amountMinor(lot.volumeL, pricePerL),
      });
      await recordEvent({ ...base, type: 'accepted', data: { pricePerL, volumeL: lot.volumeL } });
    }
  }

  if (result === 'rejected') {
    await Alert.create({
      type: 'quality', severity: 'warning', facility: facilityId || lot.facility, lotCode: lot.code,
      title: `${lot.code} failed ${stage} testing`, message: failures.map((f) => f.message).join('. '),
    });
  }
  return test;
}

export async function createCollection(input, actor) {
  const { farmerId, facilityId, volumeL, collectedAt, session, temperatureC, clientRef, test } = input;

  if (clientRef) {
    const existing = await Lot.findOne({ clientRef, collectedBy: actor.id });
    if (existing) return { lot: existing, duplicate: true };
  }
  if (!ADMIN_LIKE.includes(actor.role) && actor.facility !== String(facilityId)) {
    throw ApiError.forbidden('You can only record deliveries for your own facility');
  }
  const [farmer, facility] = await Promise.all([
    Farmer.findById(farmerId).select('memberNo status').lean(),
    Facility.findById(facilityId).select('type status').lean(),
  ]);
  if (!farmer) throw ApiError.notFound('Farmer not found');
  if (farmer.status !== 'active') throw ApiError.conflict('This farmer is suspended');
  if (!facility || facility.status !== 'active') throw ApiError.notFound('Facility not found');
  if (!['collection_point', 'chilling_center'].includes(facility.type)) throw ApiError.badRequest('Milk can only be collected at a collection point or chilling center');

  const at = collectedAt ? new Date(collectedAt) : new Date();
  const code = await codes.lot(at);
  const lot = await Lot.create({
    code, farmer: farmerId, facility: facilityId, collectedBy: actor.id, volumeL, collectedAt: at,
    session, temperatureC, clientRef,
  });
  await putStock(lot._id, facilityId, null, volumeL);
  await recordEvent({
    subjectType: 'lot', subjectCode: code, type: 'collected', facility: facilityId, actor: actor.id, at,
    data: { volumeL, farmer: farmer.memberNo, session, temperatureC: temperatureC ?? null },
  });

  let testDoc = null;
  if (test) testDoc = await applyQualityTest(lot, test, actor, 'intake', facilityId);
  const fresh = await Lot.findById(lot._id).lean();
  return { lot: fresh, test: testDoc, duplicate: false };
}
