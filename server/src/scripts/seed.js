/**
 * Demo data: a small but complete dairy chain (14 days of deliveries, tests, cold chain, transfers,
 * a processed batch, an order and a paid cycle). Development only: it wipes the database first.
 */
import { env } from '../config/env.js';
import { connectDb, disconnectDb } from '../config/db.js';
import mongoose from 'mongoose';
import * as M from '../models/index.js';
import { hashPassword } from '../services/auth.service.js';
import { createCollection } from '../services/collection.service.js';
import { createTransfer, receiveTransfer } from '../services/transfer.service.js';
import { startBatch, completeBatch, placeOrder, transition } from '../services/production.service.js';
import { recordReading } from '../services/coldchain.service.js';
import * as pay from '../services/payment.service.js';

if (env.isProd && process.env.SEED_FORCE !== 'true') {
  console.error('Refusing to seed a production database. Set SEED_FORCE=true if you really mean it.');
  process.exit(1);
}

const PASSWORD = process.env.SEED_PASSWORD || 'DairyTrace#2026';
let seedState = 20261215;
const rand = () => { seedState |= 0; seedState = (seedState + 0x6d2b79f5) | 0; let t = Math.imul(seedState ^ (seedState >>> 15), 1 | seedState); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const between = (a, b) => a + rand() * (b - a);
const r1 = (n) => Math.round(n * 10) / 10;
const r2 = (n) => Math.round(n * 100) / 100;
const actor = (u) => ({ id: String(u._id), role: u.role, name: u.name, facility: u.facility ? String(u.facility) : null });

await connectDb();
await mongoose.connection.dropDatabase();
await Promise.all(mongoose.modelNames().map((n) => mongoose.model(n).syncIndexes()));
await M.Settings.create({ key: 'default' });

const fac = async (code, name, type, county, extra = {}) => M.Facility.create({ code, name, type, location: { county }, ...extra });
const cp = [
  await fac('CP-LIM', 'Limuru Collection Point', 'collection_point', 'Kiambu'),
  await fac('CP-KIK', 'Kikuyu Collection Point', 'collection_point', 'Kiambu'),
  await fac('CP-NYE', 'Naivasha Road Collection Point', 'collection_point', 'Nakuru'),
];
const cc = await fac('CC-LIM', 'Limuru Chilling Center', 'chilling_center', 'Kiambu', { capacityL: 30000 });
const proc = await fac('PR-RVC', 'Rift Valley Creameries', 'processor', 'Nakuru');
const retailers = [await fac('RT-WGT', 'Westlands Fresh Market', 'retailer', 'Nairobi'), await fac('RT-KIL', 'Kileleshwa Grocers', 'retailer', 'Nairobi')];

const tanks = await M.Tank.insertMany([
  { facility: cc._id, name: 'Tank A', capacityL: 10000 },
  { facility: cc._id, name: 'Tank B', capacityL: 10000 },
  { facility: cc._id, name: 'Tank C', capacityL: 8000 },
  { facility: proc._id, name: 'Intake Silo', capacityL: 12000 },
]);

const names = ['Wanjiru Kamau', 'John Mwangi', 'Grace Njeri', 'Peter Kariuki', 'Mary Wambui', 'Samuel Kimani', 'Esther Nyokabi', 'David Maina', 'Lucy Wangari', 'Joseph Gitau', 'Agnes Muthoni', 'Daniel Karanja', 'Ruth Wairimu', 'Paul Ndung\'u', 'Beatrice Waithera', 'Stephen Mburu', 'Faith Nduta', 'James Macharia', 'Susan Wanjiku', 'Francis Ngugi', 'Joyce Nyambura', 'Michael Kuria', 'Anne Chebet', 'Kevin Rotich'];
const wards = ['Limuru Central', 'Ndeiya', 'Karai', 'Kinoo', 'Kabete', 'Githiga'];
const farmers = [];
for (let i = 0; i < names.length; i++) {
  farmers.push(await M.Farmer.create({
    memberNo: await M.codes.farmer(), name: names[i], phone: `+2547000${String(10000 + i * 37).slice(-5)}`,
    location: { county: cp[i % 3].location.county, ward: wards[i % wards.length], village: `Village ${i % 5 + 1}` },
    herdSize: Math.round(between(2, 18)), collectionPoint: cp[i % 3]._id,
    payment: { method: 'mpesa', account: `+2547000${String(10000 + i * 37).slice(-5)}` },
    advanceBalanceMinor: i % 6 === 0 ? 300000 : 0,
  }));
}

const mk = async (email, name, role, extra = {}) => M.User.create({ email, name, role, passwordHash: await hashPassword(PASSWORD), ...extra });
const admin = await mk('admin@dairytrace.test', 'Amina Odhiambo', 'admin');
const finance = await mk('finance@dairytrace.test', 'Brian Otieno', 'finance');
const clerks = [
  await mk('clerk@dairytrace.test', 'Caroline Wafula', 'collection_clerk', { facility: cp[0]._id }),
  await mk('clerk2@dairytrace.test', 'Dennis Kipchirchir', 'collection_clerk', { facility: cp[1]._id }),
  await mk('clerk3@dairytrace.test', 'Elizabeth Achieng', 'collection_clerk', { facility: cp[2]._id }),
];
const chilling = await mk('chilling@dairytrace.test', 'Felix Mutua', 'chilling_manager', { facility: cc._id });
const inspector = await mk('inspector@dairytrace.test', 'Gladys Chepkoech', 'inspector');
const processor = await mk('processor@dairytrace.test', 'Hassan Abdi', 'processor', { facility: proc._id });
const retailer = await mk('retailer@dairytrace.test', 'Irene Muriuki', 'retailer', { facility: retailers[0]._id });
await mk('farmer@dairytrace.test', farmers[0].name, 'farmer', { farmer: farmers[0]._id });
const A = { admin: actor(admin), finance: actor(finance), chilling: actor(chilling), processor: actor(processor), retailer: actor(retailer), inspector: actor(inspector) };

// ---- 14 days of deliveries ----
const now = new Date();
let lotCount = 0;
for (let d = 14; d >= 0; d--) {
  for (const session of ['morning', 'evening']) {
    const when = new Date(now); when.setUTCDate(when.getUTCDate() - d); when.setUTCHours(session === 'morning' ? 2 : 14, Math.round(between(0, 59)), 0, 0);
    if (when > now) continue;
    for (const [i, f] of farmers.entries()) {
      if (session === 'evening' && i % 3 === 0) continue;
      if (rand() < 0.08) continue;
      const bad = rand();
      const fat = Math.min(4.8, Math.max(2.6, 3.65 + (rand() - 0.5) * 1.1));
      await createCollection({
        farmerId: String(f._id), facilityId: String(cp[i % 3]._id), volumeL: r1(between(8, 55)), session, collectedAt: when,
        temperatureC: r1(between(17, 27)),
        test: {
          fatPct: r2(fat), snfPct: r2(between(8.1, 8.9)), acidityPct: bad < 0.03 ? 0.21 : r2(between(0.13, 0.17)),
          temperatureC: r1(between(17, 27)), alcoholTest: 'pass', antibiotic: bad > 0.99 ? 'positive' : 'negative', adulterationDetected: false,
        },
      }, actor(clerks[i % 3]));
      lotCount++;
    }
  }
}

// ---- transfers: collection points -> chilling center -> processor ----
const toTank = [tanks[0], tanks[1], tanks[2]];
let t = 0;
for (const point of cp) {
  const rows = await M.LotStock.find({ facility: point._id, volumeL: { $gt: 0 } }).populate('lot', 'status collectedAt').lean();
  const eligible = rows.filter((r) => ['accepted', 'conditional'].includes(r.lot?.status) && now - r.lot.collectedAt > 36 * 3600_000);
  if (!eligible.length) continue;
  const clerk = clerks[cp.indexOf(point)];
  const tr = await createTransfer({ from: String(point._id), to: String(cc._id), items: eligible.map((r) => ({ lot: String(r.lot._id), volumeL: r.volumeL })), vehicle: `KDG ${100 + t}T`, driver: 'Samuel Rono', dispatchTempC: 6 }, actor(clerk));
  await receiveTransfer(tr._id, { receivedVolumeL: r1(tr.totalVolumeL * 0.995), toTank: String(toTank[t % 3]._id), receiveTempC: 4.6 }, A.chilling);
  t++;
}
const inTank = await M.LotStock.find({ facility: cc._id, volumeL: { $gt: 0 } }).populate('lot', 'collectedAt').lean();
const older = inTank.filter((r) => now - r.lot.collectedAt > 6 * 86400_000);
if (older.length) {
  const items = older.slice(0, 40).map((r) => ({ lot: String(r.lot._id), tank: r.tank ? String(r.tank) : null, volumeL: r.volumeL }));
  const tr = await createTransfer({ from: String(cc._id), to: String(proc._id), items, vehicle: 'KCT 482Y', driver: 'Peter Langat', dispatchTempC: 4.2 }, A.chilling);
  await receiveTransfer(tr._id, { receivedVolumeL: r1(tr.totalVolumeL * 0.998), toTank: String(tanks[3]._id), receiveTempC: 4.8 }, A.processor);
  const stock = await M.LotStock.find({ facility: proc._id, volumeL: { $gt: 0 } }).lean();
  const use = stock.slice(0, 25).map((r) => ({ lot: String(r.lot), tank: r.tank ? String(r.tank) : null, volumeL: r.volumeL }));
  const batch = await startBatch({ facility: String(proc._id), inputs: use, product: 'pasteurized_milk', process: { pasteurisationTempC: 72, holdSeconds: 15 } }, A.processor);
  await completeBatch(batch._id, { outputs: [{ quantity: Math.round(batch.totalInputL * 0.97), unit: 'L', shelfLifeDays: 7 }] }, A.processor);
  const order = await placeOrder({ processor: String(proc._id), items: [{ product: 'pasteurized_milk', quantity: Math.min(200, Math.round(batch.totalInputL * 0.3)), unit: 'L' }] }, A.retailer);
  await transition(order._id, 'accepted', A.processor);
  await transition(order._id, 'dispatched', A.processor);
  await transition(order._id, 'delivered', A.retailer);
  await placeOrder({ processor: String(proc._id), items: [{ product: 'pasteurized_milk', quantity: 120, unit: 'L' }] }, A.retailer);
}

// ---- cold chain: 24h of readings, one tank drifting warm ----
for (const [idx, tank] of tanks.slice(0, 3).entries()) {
  for (let h = 24; h >= 0; h--) {
    const at = new Date(now.getTime() - h * 3600_000);
    let temp = r1(between(2.8, 4.1));
    if (idx === 2 && h <= 2) temp = r1(5.4 + (2 - h) * 1.1); // Tank C warming
    await recordReading(tank.toObject(), { tempC: temp, at, source: 'sensor' }, null);
  }
}

// ---- a paid cycle over the older deliveries ----
const periodEnd = new Date(now.getTime() - 7 * 86400_000);
const cycle = await pay.generateCycle({ periodStart: new Date(now.getTime() - 16 * 86400_000), periodEnd, notes: 'Seed cycle' }, A.finance);
await pay.submitCycle(cycle._id, A.finance);
await pay.approveCycle(cycle._id, A.admin);
await pay.payCycle(cycle._id, A.admin);

console.log(`\nSeeded: ${farmers.length} farmers, ${lotCount} deliveries, 4 tanks, 1 paid cycle.`);
console.log(`Sign in with any of these (password: ${PASSWORD})`);
for (const u of await M.User.find().sort({ role: 1 }).lean()) console.log(`  ${u.role.padEnd(17)} ${u.email}`);
await disconnectDb();
