import { describe, expect, it } from 'vitest';
import {
  coveredModels,
  investigationFeed,
  latestRecalls,
  recallFeed,
  yearRuns,
} from './record-feeds.service.js';

describe('record feeds', () => {
  it('writes consecutive years as runs', () => {
    expect(yearRuns([2008, 2003, 2004, 2005, 2004])).toEqual([
      [2003, 2005],
      [2008, 2008],
    ]);
    expect(yearRuns([])).toEqual([]);
  });

  it('names the models a record covers, each to its page, the rest counted', () => {
    const { models, moreModels } = coveredModels([
      'toyota|rav4|2019',
      'toyota|corolla|2004',
      'toyota|corolla|2003',
      'nobody|flying carpet|2001',
    ]);
    expect(moreModels).toBe(0);
    expect(models.map((m) => `${m.make} ${m.name}`)).toEqual([
      'Nobody Flying Carpet',
      'Toyota Corolla',
      'Toyota RAV4',
    ]);
    const corolla = models.find((m) => m.name === 'Corolla')!;
    expect(corolla.years).toEqual([[2003, 2004]]);
    expect(corolla.path).toBe('/models/toyota/corolla');
    // One year: that year's page.
    expect(models.find((m) => m.name === 'RAV4')!.path).toMatch(
      /^\/models\/toyota\/rav4\/2019$|^\/car\//,
    );
    // No page on the site: named, not linked.
    expect(models[0].path).toBeUndefined();
    expect(coveredModels(['toyota|rav4|2019', 'toyota|corolla|2004'], 1).moreModels).toBe(1);
  });

  it('lists the latest recalls newest first, with every month on file', () => {
    const feed = recallFeed()!;
    expect(feed.month).toBeUndefined();
    expect(feed.recalls.length).toBeGreaterThan(10);
    for (let i = 1; i < feed.recalls.length; i++) {
      expect(feed.recalls[i].date <= feed.recalls[i - 1].date).toBe(true);
    }
    expect(feed.recalls[0].models.length).toBeGreaterThan(0);
    expect(feed.months[0].month).toBe(feed.recalls[0].date.slice(0, 7));
    expect(feed.months.every((m, i) => i === 0 || m.month < feed.months[i - 1].month)).toBe(true);
  });

  it('gives the newest few recalls alone, each with its first models', () => {
    const latest = latestRecalls(3, 2);
    expect(latest).toHaveLength(3);
    expect(latest.map((r) => r.number)).toEqual(
      recallFeed()!
        .recalls.slice(0, 3)
        .map((r) => r.number),
    );
    expect(latest.every((r) => r.models.length <= 2)).toBe(true);
    expect(latestRecalls(500)).toHaveLength(50);
  });

  it('lists a month’s recalls, and nothing for a month without any', () => {
    const october = recallFeed('2026-10')!;
    expect(october.month).toBe('2026-10');
    expect(october.recalls.length).toBe(october.months.find((m) => m.month === '2026-10')!.count);
    expect(october.recalls.every((r) => r.date.startsWith('2026-10'))).toBe(true);
    expect(recallFeed('2026-13')).toBeNull();
    expect(recallFeed('1980-01')).toBeNull();
    expect(recallFeed('../etc')).toBeNull();
  });

  it('lists the open investigations, and those closed in the last year', () => {
    const now = new Date('2026-12-03T12:00:00Z');
    const feed = investigationFeed(now);
    expect(feed.open.length).toBeGreaterThan(0);
    expect(feed.open.every((record) => !record.closed && record.models.length > 0)).toBe(true);
    // Left open in NHTSA's file for decades: not counted as open now.
    expect(feed.open.every((record) => record.opened >= '2012')).toBe(true);
    expect(feed.closed.every((record) => record.closed! >= '2025-12-03')).toBe(true);
    // Audits of a rental fleet's paperwork are not about the car.
    expect([...feed.open, ...feed.closed].some((r) => /rental/i.test(r.subject))).toBe(false);
  });
});

describe('open investigations on model pages', () => {
  it('lists those still open, newest first, within the model’s own years', async () => {
    const { getModelOverview } = await import('./car.service.js');
    const cutoff = String(new Date().getFullYear() - 15);
    let seen = 0;
    for (const [make, model] of [
      ['acura', 'mdx'],
      ['honda', 'civic'],
      ['ford', 'explorer'],
      ['toyota', 'rav4'],
    ]) {
      const page = getModelOverview(make, model)!;
      const list = page.investigations ?? [];
      seen += list.length;
      for (const [i, record] of list.entries()) {
        expect(record.opened.slice(0, 4) > cutoff).toBe(true);
        if (i > 0) expect(record.opened <= list[i - 1].opened).toBe(true);
        for (const [from, to] of record.years) {
          expect(from).toBeGreaterThanOrEqual(page.first);
          expect(to).toBeLessThanOrEqual(page.last);
          expect(from).toBeLessThanOrEqual(to);
        }
      }
    }
    expect(seen).toBeGreaterThan(0);
  });
});

describe('what owners complain of, by model', () => {
  it('sums each model’s complaints by problem area, most first', async () => {
    const { getModelOverview } = await import('./car.service.js');
    const problems = getModelOverview('jeep', 'cherokee')!.problems!;
    expect(problems[0].slug).toBe('transmission');
    expect(problems.length).toBeLessThanOrEqual(5);
    for (let i = 1; i < problems.length; i++) {
      expect(problems[i].complaints).toBeLessThanOrEqual(problems[i - 1].complaints);
    }
  });
});
