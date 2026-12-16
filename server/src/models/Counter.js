import mongoose from 'mongoose';

const schema = new mongoose.Schema({ _id: String, seq: { type: Number, default: 0 } }, { versionKey: false });
export const Counter = mongoose.model('Counter', schema);

/** Atomic, race-free sequence numbers (replaces countDocuments()+1, which collides under load). */
export async function nextSeq(key) {
  const doc = await Counter.findByIdAndUpdate(key, { $inc: { seq: 1 } }, { new: true, upsert: true });
  return doc.seq;
}

const pad = (n, w) => String(n).padStart(w, '0');
const ymd = (d = new Date()) => d.toISOString().slice(2, 10).replace(/-/g, '');

export const codes = {
  farmer: async () => `F-${pad(await nextSeq('farmer'), 5)}`,
  lot: async (d) => { const k = ymd(d); return `LOT-${k}-${pad(await nextSeq(`lot:${k}`), 4)}`; },
  transfer: async (d) => { const k = ymd(d); return `TR-${k}-${pad(await nextSeq(`tr:${k}`), 3)}`; },
  batch: async (d) => { const k = ymd(d); return `PB-${k}-${pad(await nextSeq(`pb:${k}`), 3)}`; },
  productLot: async (d) => { const k = ymd(d); return `PL-${k}-${pad(await nextSeq(`pl:${k}`), 3)}`; },
  order: async (d) => { const k = ymd(d); return `ORD-${k}-${pad(await nextSeq(`ord:${k}`), 3)}`; },
  cycle: async (d = new Date()) => { const k = d.toISOString().slice(0, 7).replace('-', ''); return `PC-${k}-${pad(await nextSeq(`pc:${k}`), 2)}`; },
};
