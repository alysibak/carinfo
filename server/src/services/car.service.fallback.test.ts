import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Express } from 'express';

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

  it('keeps the stand-in cars out of the CDN', async () => {
    const res = await request(app).get('/api/cars/makes');
    expect(res.body.data).toEqual(['Ford', 'Toyota']);
    expect(res.headers['vercel-cdn-cache-control']).toBeUndefined();
  });
});
