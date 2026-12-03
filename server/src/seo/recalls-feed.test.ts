import request from 'supertest';
import { describe, expect, it } from 'vitest';
import app from '../app.js';
import { recallsRss } from './recalls-feed.js';

describe('recalls feed', () => {
  it('writes each recall as an item: the part and models, its place on the month’s page', () => {
    const xml = recallsRss(
      [
        {
          number: '2026531',
          date: '2026-10-29',
          system: 'Steering',
          kind: 'safety',
          units: 42868,
          summary:
            'Issue: \nOn certain vehicles, the steering could fail & lock. \n\nSafety Risk: \nA crash.',
          models: [
            { make: 'Acura', name: 'MDX', years: [[2022, 2024]], path: '/models/acura/mdx' },
            { make: 'Honda', name: 'Pilot', years: [[2023, 2025]] },
          ],
          moreModels: 1,
        },
      ],
      'https://carinfo.example',
      '2026-12-02',
    );
    expect(xml).toContain('<rss version="2.0"');
    expect(xml).toContain('<link>https://carinfo.example/recalls</link>');
    expect(xml).toContain(
      '<title>Steering: 2022–2024 Acura MDX, 2023–2025 Honda Pilot and 1 more model</title>',
    );
    expect(xml).toContain('<link>https://carinfo.example/recalls/2026-10#recall-2026531</link>');
    expect(xml).toContain('<guid isPermaLink="false">transport-canada-recall-2026531</guid>');
    expect(xml).toContain('<pubDate>Thu, 29 Oct 2026 12:00:00 GMT</pubDate>');
    expect(xml).toContain('the steering could fail &amp; lock.');
    expect(xml).toContain('42,868 vehicles in Canada.');
    expect(xml).toContain('<lastBuildDate>Wed, 02 Dec 2026 12:00:00 GMT</lastBuildDate>');
  });

  it('serves the latest recalls at /recalls.xml', async () => {
    const res = await request(app).get('/recalls.xml');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/^application\/rss\+xml/);
    expect(res.text.match(/<item>/g)?.length).toBe(30);
    expect(res.text).toMatch(/<link>https?:\/\/[^<]+\/recalls\/\d{4}-\d{2}#recall-\d+<\/link>/);
  });
});
