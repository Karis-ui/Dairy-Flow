import { describe, it, expect } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';

const app = createApp();

describe('API surface (no database needed)', () => {
  it('serves health and sets security headers', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.headers['content-security-policy']).toContain("default-src 'none'");
    expect(res.headers['x-request-id']).toBeTruthy();
  });

  it('answers unknown routes with JSON, not HTML', async () => {
    const res = await request(app).get('/api/v1/nope');
    expect(res.status).toBe(401); // auth gate comes first: unauthenticated callers learn nothing about routes
    expect(res.body.success).toBe(false);
  });

  it('rejects requests without a token', async () => {
    const res = await request(app).get('/api/v1/farmers');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects tokens signed with the wrong key or algorithm', async () => {
    const bad = jwt.sign({ role: 'admin' }, 'x'.repeat(40), { subject: '64b64b64b64b64b64b64b64b' });
    const res = await request(app).get('/api/v1/farmers').set('Authorization', `Bearer ${bad}`);
    expect(res.status).toBe(401);
    const none = `${Buffer.from('{"alg":"none"}').toString('base64url')}.${Buffer.from('{"sub":"1","role":"admin"}').toString('base64url')}.`;
    expect((await request(app).get('/api/v1/farmers').set('Authorization', `Bearer ${none}`)).status).toBe(401);
  });

  it('validates login input before touching the database', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({ email: 'not-an-email', password: '' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.length).toBeGreaterThan(0);
  });

  it('blocks NoSQL operator injection in the login body', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({ email: { $gt: '' }, password: { $gt: '' } });
    expect(res.status).toBe(400);
  });

  it('requires the CSRF header on cookie endpoints', async () => {
    expect((await request(app).post('/api/v1/auth/refresh')).status).toBe(403);
    expect((await request(app).post('/api/v1/auth/logout')).status).toBe(403);
  });

  it('rejects disallowed CORS origins', async () => {
    const res = await request(app).get('/api/v1/health').set('Origin', 'https://evil.example');
    expect(res.status).toBe(403);
  });

  it('rejects malformed JSON cleanly', async () => {
    const res = await request(app).post('/api/v1/auth/login').set('Content-Type', 'application/json').send('{bad');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('BAD_JSON');
  });

  it('caps request body size', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({ email: 'a@b.co', password: 'x'.repeat(200_000) });
    expect(res.status).toBe(413);
  });
});
