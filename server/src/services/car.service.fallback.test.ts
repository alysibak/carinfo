import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Express } from 'express';
import { hasTestDatabase } from '../__tests__/helpers/testDb.js';

/**
 * A deployment whose car data is missing. The data loads once per process, so
 * this takes a fresh copy of the app that finds no file.
 */
let app: Express;

beforeAll(async () => {
  vi.resetModules();
  vi.doMock('../utils/data-paths.js', () => ({
    resolveDataFile: () => null,
    dataFileCandidates: (name: string) => [name],
  }));
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  app = (await import('../app.js')).default;
});

afterAll(() => {
  vi.doUnmock('../utils/data-paths.js');
  vi.restoreAllMocks();
  vi.resetModules();
});

describe('without the car data', () => {
  it('fails the health check rather than calling two built-in cars healthy', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(503);
    expect(res.body).toMatchObject({ status: 'error', carsTotal: 2 });
  });

  it.skipIf(!hasTestDatabase)('leaves a saved garage alone', async () => {
    // Fresh copies again, so the helpers share the app's own modules.
    const db = await import('../__tests__/helpers/testDb.js');
    const { signUp, SITE, TEST_AUTH_SECRET } = await import('../__tests__/helpers/auth.js');
    const { getPool } = await import('../db/pool.js');
    process.env.BETTER_AUTH_SECRET = TEST_AUTH_SECRET;
    await db.useTestDatabase();
    try {
      const user = await signUp(app, 'driver@example.com');
      const as = { cookie: user.cookie, origin: SITE };
      await request(app).get('/api/me').set(as);
      await getPool().query(
        `INSERT INTO garage_items (user_id, car_id) VALUES ($1, 'a-real-car')`,
        [user.id],
      );
      const res = await request(app)
        .put('/api/me/garage')
        .set(as)
        .send({ carIds: ['a-real-car'] });
      expect(res.status).toBe(503);
      expect((await request(app).get('/api/me/garage').set(as)).body.data.ids).toEqual([
        'a-real-car',
      ]);
    } finally {
      await db.closeTestDatabase();
      delete process.env.BETTER_AUTH_SECRET;
    }
  });

  it('keeps the stand-in cars out of the CDN', async () => {
    const res = await request(app).get('/api/cars/makes');
    expect(res.body.data).toEqual(['Ford', 'Toyota']);
    expect(res.headers['vercel-cdn-cache-control']).toBeUndefined();
  });
});
