import express from 'express';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { dataCache } from './cache.js';
import { errorHandler } from './error-handler.js';
import { requestContext } from './request-context.js';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('dataCache', () => {
  it('leaves a crash uncached, under no tag of the data’s', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'log').mockImplementation(() => {});
    let broken = true;
    const app = express();
    app.use(requestContext);
    app.get('/api/thing', dataCache(), (_req, res) => {
      if (broken) throw new Error('boom');
      res.json({ data: 'the answer' });
    });
    app.use(errorHandler);

    const crash = await request(app).get('/api/thing?token=s3cret');
    expect(crash.status).toBe(500);
    expect(crash.headers['cache-control']).toBe('no-store');
    expect(crash.headers['vercel-cdn-cache-control']).toBeUndefined();
    expect(logged.mock.calls.flat().map(String).join(' ')).not.toContain('s3cret');

    broken = false;
    const again = await request(app)
      .get('/api/thing?token=s3cret')
      .set('if-none-match', crash.headers.etag ?? '"none"');
    expect(again.status).toBe(200);
    expect(again.body).toEqual({ data: 'the answer' });
  });
});
