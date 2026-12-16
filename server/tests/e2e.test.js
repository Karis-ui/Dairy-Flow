/**
 * End-to-end tests against a real MongoDB. Run with:
 *   E2E=1 MONGODB_URI=mongodb://127.0.0.1:27017/dairytrace_e2e npm test
 * WARNING: this seeds (and therefore wipes) the database named in MONGODB_URI.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { execSync } from 'node:child_process';
import mongoose from 'mongoose';

const run = process.env.E2E ? describe : describe.skip;
const PASSWORD = 'DairyTrace#2026';

run('DairyTrace end-to-end', () => {
  let app, TraceEvent;
  const sessions = {};
  const api = (role) => {
    const s = sessions[role];
    const wrap = (method) => (url) => request(app)[method](`/api/v1${url}`).set('Authorization', `Bearer ${s.token}`);
    return { get: wrap('get'), post: wrap('post'), patch: wrap('patch'), put: wrap('put') };
  };
  async function login(role, email = `${role}@dairytrace.test`) {
    const agent = request.agent(app);
    const res = await agent.post('/api/v1/auth/login').send({ email, password: PASSWORD });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    sessions[role] = { token: res.body.data.accessToken, agent, cookie: res.headers['set-cookie'] };
    return res;
  }

  beforeAll(async () => {
    execSync('node src/scripts/seed.js', { env: { ...process.env, NODE_ENV: 'development', LOG_LEVEL: 'silent' }, stdio: 'pipe', timeout: 120_000 });
    const { createApp } = await import('../src/app.js');
    const { connectDb } = await import('../src/config/db.js');
    ({ TraceEvent } = await import('../src/models/Trace.js'));
    await connectDb();
    app = createApp();
    for (const r of ['admin', 'finance', 'clerk', 'chilling', 'processor', 'retailer', 'farmer', 'inspector']) await login(r);
    await login('clerk2', 'clerk2@dairytrace.test');
  }, 150_000);

  afterAll(async () => { await mongoose.disconnect(); });

  describe('authentication', () => {
    it('sets an httpOnly, path-scoped refresh cookie and never returns the hash', async () => {
      const res = await request(app).post('/api/v1/auth/login').send({ email: 'admin@dairytrace.test', password: PASSWORD });
      const cookie = res.headers['set-cookie'][0];
      expect(cookie).toMatch(/dt_rt=/);
      expect(cookie).toMatch(/HttpOnly/i);
      expect(cookie).toMatch(/SameSite=Strict/i);
      expect(cookie).toMatch(/Path=\/api\/v1\/auth/);
      expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|\$2[aby]\$/);
      expect(res.body.data.user.permissions).toContain('*');
    });

    it('gives the same error for unknown email and wrong password', async () => {
      const a = await request(app).post('/api/v1/auth/login').send({ email: 'nobody@dairytrace.test', password: 'Wrong#Pass123' });
      const b = await request(app).post('/api/v1/auth/login').send({ email: 'inspector@dairytrace.test', password: 'Wrong#Pass123' });
      expect(a.status).toBe(401);
      expect(b.status).toBe(401);
      expect(a.body.error.message).toBe(b.body.error.message);
    });

    it('locks an account after repeated failures', async () => {
      let last;
      for (let i = 0; i < 6; i++) last = await request(app).post('/api/v1/auth/login').send({ email: 'retailer@dairytrace.test', password: 'Wrong#Pass123' });
      expect(last.status).toBe(423);
      const right = await request(app).post('/api/v1/auth/login').send({ email: 'retailer@dairytrace.test', password: PASSWORD });
      expect(right.status).toBe(423); // even the right password is refused while locked
    });

    it('rotates refresh tokens and revokes the family on replay', async () => {
      const agent = request.agent(app);
      await agent.post('/api/v1/auth/login').send({ email: 'inspector@dairytrace.test', password: PASSWORD });
      const first = (await agent.get('/api/v1/health')).request.cookies; // agent keeps the jar
      void first;
      const jar = (await request(app).post('/api/v1/auth/login').send({ email: 'inspector@dairytrace.test', password: PASSWORD })).headers['set-cookie'];
      const oldCookie = jar[0].split(';')[0];
      const r1 = await request(app).post('/api/v1/auth/refresh').set('X-Requested-With', 'dairytrace').set('Cookie', oldCookie);
      expect(r1.status).toBe(200);
      const newCookie = r1.headers['set-cookie'][0].split(';')[0];
      expect(newCookie).not.toBe(oldCookie);
      // immediate replay = benign double submit
      const race = await request(app).post('/api/v1/auth/refresh').set('X-Requested-With', 'dairytrace').set('Cookie', oldCookie);
      expect(race.status).toBe(401);
      expect(race.body.error.code).toBe('REFRESH_RACE');
      await new Promise((r) => setTimeout(r, 10_500));
      // replay after the grace window = theft signal: kills the whole family, including the new token
      const stolen = await request(app).post('/api/v1/auth/refresh').set('X-Requested-With', 'dairytrace').set('Cookie', oldCookie);
      expect(stolen.status).toBe(401);
      const after = await request(app).post('/api/v1/auth/refresh').set('X-Requested-With', 'dairytrace').set('Cookie', newCookie);
      expect(after.status).toBe(401);
    }, 25_000);
  });

  describe('access control', () => {
    it('keeps finance data away from non-finance roles', async () => {
      for (const r of ['clerk', 'chilling', 'processor', 'farmer']) expect((await api(r).get('/payments/cycles')).status, r).toBe(403);
    });
    it('keeps collections away from retailers and processors', async () => {
      expect((await api('processor').get('/collections')).status).toBe(403);
      expect((await api('farmer').get('/farmers')).status).toBe(403);
    });
    it('only admins manage users', async () => {
      expect((await api('finance').get('/users')).status).toBe(403);
      expect((await api('admin').get('/users')).status).toBe(200);
    });
    it('scopes clerks to their own facility', async () => {
      const mine = await api('clerk').get('/collections?limit=100');
      const facilities = new Set(mine.body.data.map((l) => l.facility.code));
      expect([...facilities]).toEqual(['CP-LIM']);
      const other = await api('clerk2').get('/collections?limit=100');
      expect(new Set(other.body.data.map((l) => l.facility.code))).toEqual(new Set(['CP-KIK']));
    });
    it('neutralises operator injection in query strings', async () => {
      // An operator object is never a valid string, so it is refused outright...
      expect((await api('admin').get('/farmers?q[$regex]=.*')).status).toBe(400);
      // ...and where it would only be coerced, it matches nothing instead of widening the query.
      const res = await api('admin').get('/farmers?status[$ne]=active');
      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(0);
    });
  });

  describe('the milk lifecycle', () => {
    let farmer, lot, rejected;
    const measurements = { fatPct: 3.9, snfPct: 8.6, acidityPct: 0.15, temperatureC: 20, alcoholTest: 'pass', antibiotic: 'negative' };

    it('records a collection with an intake test and prices it', async () => {
      const farmers = await api('clerk').get('/farmers?limit=50');
      expect(farmers.status).toBe(200);
      farmer = farmers.body.data[0];
      const cp = (await api('clerk').get('/auth/me').catch(() => null)) || null; void cp;
      const me = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${sessions.clerk.token}`);
      const facilityId = me.body.data.facility.id;
      const res = await api('clerk').post('/collections').send({ farmerId: farmer._id, facilityId, volumeL: 42.3, session: 'morning', clientRef: 'dev-1-abc', test: measurements });
      expect(res.status, JSON.stringify(res.body)).toBe(201);
      lot = res.body.data.lot;
      expect(lot.code).toMatch(/^LOT-\d{6}-\d{4}$/);
      expect(lot.status).toBe('accepted');
      expect(lot.pricePerL).toBeGreaterThan(45); // above-baseline fat and SNF earn a premium
      expect(lot.amountMinor).toBe(Math.round(42.3 * lot.pricePerL * 100));
      sessions.facilityId = facilityId;
    });

    it('is idempotent for offline retries', async () => {
      const again = await api('clerk').post('/collections').send({ farmerId: farmer._id, facilityId: sessions.facilityId, volumeL: 42.3, session: 'morning', clientRef: 'dev-1-abc', test: measurements });
      expect(again.status).toBe(200);
      expect(again.body.data.duplicate).toBe(true);
      expect(again.body.data.lot.code).toBe(lot.code);
    });

    it('refuses deliveries for another facility', async () => {
      const res = await api('clerk2').post('/collections').send({ farmerId: farmer._id, facilityId: sessions.facilityId, volumeL: 10, session: 'morning' });
      expect(res.status).toBe(403);
    });

    it('rejects unsafe milk, removes its stock and raises an alert', async () => {
      const res = await api('clerk').post('/collections').send({ farmerId: farmer._id, facilityId: sessions.facilityId, volumeL: 30, session: 'evening', test: { ...measurements, antibiotic: 'positive' } });
      rejected = res.body.data.lot;
      expect(rejected.status).toBe('rejected');
      expect(rejected.amountMinor).toBe(0);
      const stock = await api('clerk').get(`/stock`);
      expect(stock.body.data.find((r) => r.lot._id === rejected._id)).toBeUndefined();
      const alerts = await api('admin').get('/alerts?limit=50');
      expect(alerts.body.data.some((a) => a.lotCode === rejected.code)).toBe(true);
    });

    it('syncs a batch where one bad record does not block the rest', async () => {
      const good = { farmerId: farmer._id, facilityId: sessions.facilityId, volumeL: 12, session: 'morning', clientRef: 'dev-1-ok', test: measurements };
      const bad = { ...good, clientRef: 'dev-1-bad', farmerId: '64b64b64b64b64b64b64b64b' };
      const res = await api('clerk').post('/collections/sync').send({ items: [good, bad] });
      expect(res.status).toBe(200);
      expect(res.body.data.map((r) => r.ok)).toEqual([true, false]);
      expect(res.body.data[1].retryable).toBe(false);
    });

    it('moves milk from collection point to chilling center, with variance detection', async () => {
      const stock = (await api('clerk').get('/stock')).body.data.find((r) => r.lot._id === lot._id);
      const tanks = (await api('chilling').get('/tanks')).body.data;
      const tank = tanks.find((t) => t.name === 'Tank A');
      const tr = await api('clerk').post('/transfers').send({ from: sessions.facilityId, to: tank.facility._id, items: [{ lot: lot._id, volumeL: stock.volumeL }], vehicle: 'KDA 123X', driver: 'Test Driver' });
      expect(tr.status, JSON.stringify(tr.body)).toBe(201);
      // the same litres cannot be dispatched twice
      const dup = await api('clerk').post('/transfers').send({ from: sessions.facilityId, to: tank.facility._id, items: [{ lot: lot._id, volumeL: stock.volumeL }] });
      expect(dup.status).toBe(409);
      // only the receiving facility may accept it
      expect((await api('processor').post(`/transfers/${tr.body.data._id}/receive`).send({ receivedVolumeL: 40 })).status).toBe(403);
      const rec = await api('chilling').post(`/transfers/${tr.body.data._id}/receive`).send({ receivedVolumeL: stock.volumeL * 0.9, toTank: tank._id, receiveTempC: 5 });
      expect(rec.status, JSON.stringify(rec.body)).toBe(200);
      expect(rec.body.data.status).toBe('disputed'); // 10% shrink is far above the 2% tolerance
      expect((await api('chilling').post(`/transfers/${tr.body.data._id}/receive`).send({ receivedVolumeL: 40 })).status).toBe(409);
      const alerts = await api('admin').get('/alerts?limit=50');
      expect(alerts.body.data.some((a) => a.type === 'transfer_variance')).toBe(true);
    });

    it('refuses a tank that is too full', async () => {
      const tank = (await api('chilling').get('/tanks')).body.data.find((t) => t.name === 'Tank C');
      const second = await api('clerk').post('/collections').send({ farmerId: farmer._id, facilityId: sessions.facilityId, volumeL: 20, session: 'morning', test: measurements });
      const tr = await api('clerk').post('/transfers').send({ from: sessions.facilityId, to: tank.facility._id, items: [{ lot: second.body.data.lot._id, volumeL: 20 }] });
      const res = await api('chilling').post(`/transfers/${tr.body.data._id}/receive`).send({ receivedVolumeL: 99999, toTank: tank._id });
      expect(res.status).toBe(409);
    });

    it('keeps a tamper-evident trail', async () => {
      const t = await api('inspector').get(`/trace/${lot.code}`);
      expect(t.status).toBe(200);
      expect(t.body.data.trail.integrity.valid).toBe(true);
      expect(t.body.data.trail.events.map((e) => e.type)).toEqual(['collected', 'tested', 'accepted', 'dispatched', 'received']);
      expect(JSON.stringify(t.body.data)).not.toMatch(/\+2547/); // no farmer phone numbers in traces
      expect(JSON.stringify(t.body.data)).not.toMatch(/pricePerL|amountMinor/); // and no prices for non-finance roles
      expect((await api('inspector').get(`/trace/${lot.code}/verify`)).body.data.valid).toBe(true);

      await TraceEvent.collection.updateOne({ subjectCode: lot.code, seq: 2 }, { $set: { 'data.result': 'rejected' } });
      const broken = await api('inspector').get(`/trace/${lot.code}/verify`);
      expect(broken.body.data.valid).toBe(false);
      expect(broken.body.data.brokenAtSeq).toBe(2);
    });

    it('rejects malformed trace codes', async () => {
      expect((await api('admin').get('/trace/DROP-TABLE')).status).toBe(400);
      expect((await api('admin').get('/trace/LOT-000000-9999')).status).toBe(404);
    });
  });

  describe('dashboards', () => {
    it('gives admins the whole chain in one payload', async () => {
      const res = await api('admin').get('/dashboard/summary');
      expect(res.status).toBe(200);
      const d = res.body.data;
      expect(d.collections.trend).toHaveLength(14);
      expect(d.collections.activeFarmers).toBeGreaterThan(10);
      expect(d.tanks.length).toBe(4);
      expect(d.tanks.some((t) => t.health !== 'ok')).toBe(true); // seeded Tank C is warming
      expect(d.alerts.open).toBeGreaterThan(0);
      expect(d.payments.paidThisMonthMinor).toBeGreaterThanOrEqual(0);
      expect(d.processing.productStock.length).toBeGreaterThan(0);
    });
    it('tailors the payload to the role', async () => {
      const r = (await api('retailer').get('/dashboard/summary')).body.data;
      expect(r.orders).toBeDefined();
      expect(r.collections).toBeUndefined();
      expect(r.payments).toBeUndefined();
      const c = (await api('clerk').get('/dashboard/summary')).body.data;
      expect(c.payments).toBeUndefined();
    });
    it('answers repeat requests quickly (cached)', async () => {
      await api('admin').get('/dashboard/summary');
      const t = Date.now();
      await api('admin').get('/dashboard/summary');
      expect(Date.now() - t).toBeLessThan(150);
    });
  });

  describe('cold chain', () => {
    it('opens, escalates and resolves an alert as temperature moves', async () => {
      const tank = (await api('chilling').get('/tanks')).body.data.find((t) => t.name === 'Tank B');
      const warm = await api('chilling').post(`/tanks/${tank._id}/readings`).send({ tempC: 7 });
      expect(warm.body.data.health).toBe('warning');
      await api('chilling').post(`/tanks/${tank._id}/readings`).send({ tempC: 9.5 });
      let alerts = (await api('chilling').get('/alerts?status=open&limit=50')).body.data.filter((a) => a.tank?._id === tank._id);
      expect(alerts).toHaveLength(1); // deduplicated, not one per reading
      expect(alerts[0].severity).toBe('critical');
      expect(alerts[0].peakTempC).toBe(9.5);
      await api('chilling').post(`/tanks/${tank._id}/readings`).send({ tempC: 3.2 });
      alerts = (await api('chilling').get('/alerts?status=open&limit=50')).body.data.filter((a) => a.tank?._id === tank._id);
      expect(alerts).toHaveLength(0);
    });
    it('rejects impossible and future readings', async () => {
      const tank = (await api('chilling').get('/tanks')).body.data[0];
      expect((await api('chilling').post(`/tanks/${tank._id}/readings`).send({ tempC: 400 })).status).toBe(400);
      expect((await api('chilling').post(`/tanks/${tank._id}/readings`).send({ tempC: 4, at: new Date(Date.now() + 3600_000) })).status).toBe(400);
    });
  });

  describe('payments', () => {
    let cycle;
    it('generates a cycle that finance cannot approve alone', async () => {
      const res = await api('finance').post('/payments/cycles').send({ periodStart: new Date(Date.now() - 6 * 86400_000), periodEnd: new Date() });
      expect(res.status, JSON.stringify(res.body)).toBe(201);
      cycle = res.body.data;
      expect(cycle.status).toBe('draft');
      expect(cycle.totals.netMinor).toBeLessThanOrEqual(cycle.totals.grossMinor);
      expect((await api('finance').post(`/payments/cycles/${cycle._id}/pay`)).status).toBe(409); // not approved yet
      expect((await api('finance').post(`/payments/cycles/${cycle._id}/submit`)).status).toBe(200);
      const self = await api('finance').post(`/payments/cycles/${cycle._id}/approve`);
      expect(self.status).toBe(403);
      expect(self.body.error.code).toBe('SEPARATION_OF_DUTIES');
    });
    it('does not pay the same lots twice', async () => {
      const again = await api('finance').post('/payments/cycles').send({ periodStart: new Date(Date.now() - 6 * 86400_000), periodEnd: new Date() });
      expect(again.status).toBe(400); // everything payable is already claimed
    });
    it('pays after a second person approves, exactly once', async () => {
      expect((await api('admin').post(`/payments/cycles/${cycle._id}/approve`)).status).toBe(200);
      const paid = await api('admin').post(`/payments/cycles/${cycle._id}/pay`);
      expect(paid.status, JSON.stringify(paid.body)).toBe(200);
      expect(paid.body.data.cycle.status).toBe('paid');
      expect((await api('admin').post(`/payments/cycles/${cycle._id}/pay`)).status).toBe(409);
      const detail = (await api('finance').get(`/payments/cycles/${cycle._id}`)).body.data;
      expect(detail.lines.every((l) => l.status === 'paid' && l.providerRef)).toBe(true);
      expect(detail.lines.reduce((s, l) => s + l.netMinor, 0)).toBe(detail.totals.netMinor);
      expect((await api('finance').post(`/payments/cycles/${cycle._id}/cancel`)).status).toBe(409);
    });
  });

  describe('retail orders', () => {
    it('runs place, accept, dispatch, deliver and traces the product back to farms', async () => {
      const proc = (await api('retailer').get('/catalog')).body.data[0].processor._id;
      const placed = await api('retailer').post('/orders').send({ processor: proc, items: [{ product: 'pasteurized_milk', quantity: 50, unit: 'L' }] });
      expect(placed.status, JSON.stringify(placed.body)).toBe(201);
      const id = placed.body.data._id;
      expect((await api('retailer').post(`/orders/${id}/dispatch`)).status).toBe(403); // retailers cannot fulfil
      expect((await api('processor').post(`/orders/${id}/dispatch`)).status).toBe(409); // must be accepted first
      expect((await api('processor').post(`/orders/${id}/accept`)).status).toBe(200);
      const dispatched = await api('processor').post(`/orders/${id}/dispatch`);
      expect(dispatched.status, JSON.stringify(dispatched.body)).toBe(200);
      expect(dispatched.body.data.allocations.length).toBeGreaterThan(0);
      expect((await api('retailer').post(`/orders/${id}/deliver`)).status).toBe(200);
      const orders = (await api('retailer').get('/orders')).body.data;
      expect(orders.every((o) => o.retailer.code === 'RT-WGT')).toBe(true);

      const orderDoc = orders.find((o) => o._id === id);
      const pl = orderDoc.allocations[0].productLot.code;
      const trace = await api('retailer').get(`/trace/${pl}`);
      expect(trace.status).toBe(200);
      expect(trace.body.data.lots.length).toBeGreaterThan(0);
      expect(trace.body.data.lots[0].farmer.name).toBeTruthy();
      expect(trace.body.data.integrity.valid).toBe(true);
    });
    it('refuses to oversell', async () => {
      const proc = (await api('retailer').get('/catalog')).body.data[0].processor._id;
      const placed = await api('retailer').post('/orders').send({ processor: proc, items: [{ product: 'pasteurized_milk', quantity: 900000, unit: 'L' }] });
      await api('processor').post(`/orders/${placed.body.data._id}/accept`);
      const res = await api('processor').post(`/orders/${placed.body.data._id}/dispatch`);
      expect(res.status).toBe(409);
    });
  });

  describe('farmer portal and admin', () => {
    it('shows a farmer only their own data', async () => {
      const res = await api('farmer').get('/me/summary');
      expect(res.status).toBe(200);
      expect(res.body.data.farmer.memberNo).toBe('F-00001');
      expect(res.body.data.farmer.advanceBalanceMinor).toBeUndefined();
      const cols = (await api('farmer').get('/me/collections?limit=100')).body.data;
      expect(cols.length).toBeGreaterThan(0);
    });
    it('creates users with a one-time password and forces a change', async () => {
      const res = await api('admin').post('/users').send({ name: 'Test Clerk', email: 'new.clerk@dairytrace.test', role: 'collection_clerk', facility: sessions.facilityId });
      expect(res.status, JSON.stringify(res.body)).toBe(201);
      expect(res.body.data.temporaryPassword).toMatch(/Aa7$/);
      expect(res.body.data.user.passwordHash).toBeUndefined();
      const login1 = await request(app).post('/api/v1/auth/login').send({ email: 'new.clerk@dairytrace.test', password: res.body.data.temporaryPassword });
      expect(login1.body.data.user.mustChangePassword).toBe(true);
      expect((await api('admin').post('/users').send({ name: 'Bad', email: 'bad@dairytrace.test', role: 'collection_clerk' })).status).toBe(400); // facility required
    });
    it('changes a password and signs out other sessions', async () => {
      await login('temp', 'inspector@dairytrace.test');
      const res = await api('temp').post('/auth/change-password').send({ currentPassword: PASSWORD, newPassword: 'NewStrongPass#2027' });
      expect(res.status, JSON.stringify(res.body)).toBe(200);
      const old = await request(app).post('/api/v1/auth/login').send({ email: 'inspector@dairytrace.test', password: PASSWORD });
      expect(old.status).toBe(401);
    });
    it('writes an audit trail that only admins can read', async () => {
      const res = await api('admin').get('/audit?limit=5');
      expect(res.status).toBe(200);
      expect(res.body.data[0]).toHaveProperty('action');
      expect((await api('finance').get('/audit')).status).toBe(403);
    });
    it('validates settings so limits stay coherent', async () => {
      const cur = (await api('admin').get('/settings')).body.data;
      const bad = await api('admin').put('/settings').send({ ...cur, coldChain: { targetMaxC: 9, alertMaxC: 6, criticalMaxC: 8 } });
      expect(bad.status).toBe(400);
    });
  });
});
