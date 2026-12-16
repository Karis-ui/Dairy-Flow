import mongoose from 'mongoose';
import { DEFAULT_SETTINGS } from '../config/constants.js';

const { Schema } = mongoose;
const num = (def) => ({ type: Number, default: def });
const p = DEFAULT_SETTINGS.pricing;
const q = DEFAULT_SETTINGS.quality;
const c = DEFAULT_SETTINGS.coldChain;

const schema = new Schema(
  {
    key: { type: String, default: 'default', unique: true },
    currency: { type: String, default: 'KES' },
    pricing: {
      basePricePerL: num(p.basePricePerL), fatBaselinePct: num(p.fatBaselinePct), fatAdjPerPoint: num(p.fatAdjPerPoint),
      snfBaselinePct: num(p.snfBaselinePct), snfAdjPerPoint: num(p.snfAdjPerPoint), minPricePerL: num(p.minPricePerL),
      maxPricePerL: num(p.maxPricePerL), coopLevyPct: num(p.coopLevyPct), maxAdvanceRecoveryPct: num(p.maxAdvanceRecoveryPct),
    },
    quality: { minFatPct: num(q.minFatPct), minSnfPct: num(q.minSnfPct), maxAcidityPct: num(q.maxAcidityPct), maxIntakeTempC: num(q.maxIntakeTempC) },
    coldChain: { targetMaxC: num(c.targetMaxC), alertMaxC: num(c.alertMaxC), criticalMaxC: num(c.criticalMaxC) },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

export const Settings = mongoose.model('Settings', schema);

let cache = { at: 0, value: null };
/** Settings are read on nearly every write; cache for 15s and drop the cache on update. */
export async function getSettings() {
  if (cache.value && Date.now() - cache.at < 15_000) return cache.value;
  let doc = await Settings.findOne({ key: 'default' }).lean();
  if (!doc) doc = (await Settings.create({ key: 'default' })).toObject();
  cache = { at: Date.now(), value: doc };
  return doc;
}
export const clearSettingsCache = () => { cache = { at: 0, value: null }; };
