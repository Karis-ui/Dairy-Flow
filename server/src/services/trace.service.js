import { createHash } from 'node:crypto';
import { TraceEvent } from '../models/Trace.js';
import { Lot } from '../models/Lot.js';
import { QualityTest } from '../models/QualityTest.js';
import { LotStock } from '../models/LotStock.js';
import { ProcessingBatch, ProductLot } from '../models/Processing.js';
import { ApiError } from '../utils/ApiError.js';

/** Deterministic JSON: keys sorted so the same event always hashes the same way. */
export function canonical(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value ?? null);
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`;
}

export function computeHash(e) {
  const body = {
    subjectCode: e.subjectCode,
    seq: e.seq,
    type: e.type,
    at: new Date(e.at).toISOString(),
    facility: e.facility ? String(e.facility) : null,
    actor: e.actor ? String(e.actor) : null,
    data: JSON.parse(JSON.stringify(e.data ?? {})),
    prevHash: e.prevHash || '',
  };
  return createHash('sha256').update(canonical(body)).digest('hex');
}

/** Re-walk a chain. Any edited, removed or re-ordered event breaks verification. */
export function verifyEvents(events) {
  let prev = '';
  for (let i = 0; i < events.length; i++) {
    const e = events[i];
    if (e.seq !== i + 1 || (e.prevHash || '') !== prev || computeHash(e) !== e.hash) {
      return { valid: false, brokenAtSeq: e.seq, checked: events.length };
    }
    prev = e.hash;
  }
  return { valid: true, checked: events.length };
}

export async function recordEvent({ subjectType, subjectCode, type, facility, actor, data = {}, at = new Date() }) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const last = await TraceEvent.findOne({ subjectCode }).sort({ seq: -1 }).select('seq hash').lean();
    const event = { subjectType, subjectCode, seq: (last?.seq ?? 0) + 1, type, at, facility, actor, data, prevHash: last?.hash || '' };
    event.hash = computeHash(event);
    try {
      return await TraceEvent.create(event);
    } catch (err) {
      if (err?.code !== 11000) throw err; // another writer took this seq: re-read and retry
    }
  }
  throw new ApiError(503, 'TRACE_BUSY', 'Could not record the event. Please retry.');
}

const farmerView = (f) => f && { _id: f._id, memberNo: f.memberNo, name: f.name, location: f.location };

async function lotTrail(lot) {
  const [events, tests, stock] = await Promise.all([
    TraceEvent.find({ subjectCode: lot.code }).sort({ seq: 1 }).populate('facility', 'name code type').populate('actor', 'name role').lean(),
    QualityTest.find({ lot: lot._id }).sort({ testedAt: 1 }).lean(),
    LotStock.find({ lot: lot._id, volumeL: { $gt: 0.0001 } }).populate('facility', 'name code type').populate('tank', 'name').lean(),
  ]);
  return { events, tests, stock, integrity: verifyEvents(events.map((e) => ({ ...e, facility: e.facility?._id, actor: e.actor?._id }))) };
}

/** Full journey for a lot (farm -> shelf) or a product lot (shelf -> farms). Contact details are never included. */
export async function getJourney(code) {
  if (code.startsWith('PL-')) {
    const product = await ProductLot.findOne({ code }).populate('facility', 'name code').lean();
    if (!product) throw ApiError.notFound('No product lot with that code');
    const batch = await ProcessingBatch.findById(product.batch).populate('facility', 'name code').lean();
    const lots = await Lot.find({ _id: { $in: batch.inputs.map((i) => i.lot) } }).populate('farmer').populate('facility', 'name code').lean();
    const trails = await Promise.all(lots.map(lotTrail));
    const events = await TraceEvent.find({ subjectCode: code }).sort({ seq: 1 }).populate('facility', 'name code type').lean();
    return {
      kind: 'product',
      code,
      product,
      batch,
      events,
      integrity: verifyEvents(events.map((e) => ({ ...e, facility: e.facility?._id }))),
      lots: lots.map((l, i) => ({ ...l, farmer: farmerView(l.farmer), trail: trails[i] })),
    };
  }

  const lot = await Lot.findOne({ code }).populate('farmer').populate('facility', 'name code type').lean();
  if (!lot) throw ApiError.notFound('No lot with that code');
  const trail = await lotTrail(lot);
  const batches = await ProcessingBatch.find({ 'inputs.lot': lot._id }).select('code product status startedAt').lean();
  const products = batches.length ? await ProductLot.find({ batch: { $in: batches.map((b) => b._id) } }).select('code product quantity unit expiryDate').lean() : [];
  return { kind: 'lot', code, lot: { ...lot, farmer: farmerView(lot.farmer) }, trail, batches, products };
}

const MONEY_ROLES = ['admin', 'finance'];

/** Retailers, processors and clerks see the journey, never what farmers were paid. Integrity is computed before redaction. */
export function redactJourney(journey, role) {
  if (MONEY_ROLES.includes(role)) return journey;
  const scrub = (events) => events
    .filter((e) => e.type !== 'paid')
    .map((e) => { if (!e.data || !('pricePerL' in e.data)) return e; const { pricePerL: _p, ...data } = e.data; return { ...e, data }; });
  const out = { ...journey };
  if (out.events) out.events = scrub(out.events);
  if (out.trail) out.trail = { ...out.trail, events: scrub(out.trail.events) };
  if (out.lots) out.lots = out.lots.map((l) => ({ ...l, trail: { ...l.trail, events: scrub(l.trail.events) }, pricePerL: undefined, amountMinor: undefined }));
  if (out.lot) out.lot = { ...out.lot, pricePerL: undefined, amountMinor: undefined, paymentStatus: undefined, cycle: undefined };
  return out;
}

export async function verifySubject(code) {
  const events = await TraceEvent.find({ subjectCode: code }).sort({ seq: 1 }).lean();
  if (!events.length) throw ApiError.notFound('No events for that code');
  return { code, ...verifyEvents(events) };
}
