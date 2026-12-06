import { describe, expect, it } from 'vitest';
import { bestUsedIndexSeo, bestUsedSeo, bestUsedTitle } from './best-used-seo.js';
import type { BestUsedList } from '../types/best-used.types.js';

const LIST: BestUsedList = {
  body: 'suvs',
  budget: 15000,
  total: 84,
  models: [
    {
      make: 'Mitsubishi',
      name: 'Outlander',
      modelPath: '/models/mitsubishi/outlander',
      avoidPage: '/years-to-avoid/mitsubishi/outlander',
      years: [
        {
          year: 2017,
          path: '/models/mitsubishi/outlander/2017',
          from: 14500,
          standing: 'best',
          complaints: 40,
        },
        {
          year: 2014,
          path: '/models/mitsubishi/outlander/2014',
          from: 11500,
          standing: 'fewer',
          complaints: 60,
        },
      ],
      lead: {
        year: 2017,
        path: '/models/mitsubishi/outlander/2017',
        from: 14500,
        standing: 'best',
        complaints: 40,
        bodyStyle: 'suv',
        stars: 5,
        lPer100km: 8.7,
        recalls: 5,
      },
    },
  ],
};

describe('budget lists for search engines', () => {
  it('names the body and budget as searchers write them', () => {
    expect(bestUsedTitle('suvs', 15000)).toBe('Best used SUVs under $15,000');
    expect(bestUsedTitle('cars', 5000)).toBe('Best used cars under $5,000');
  });

  it('lists each model’s newest better year with its price, rating and fuel use', () => {
    const seo = bestUsedSeo(LIST);
    expect(seo.title).toBe('Best used SUVs under $15,000');
    expect(seo.canonicalPath).toBe('/best-used/suvs-under-15000');
    expect(seo.description).toContain('84 models');
    expect(seo.description).toContain('2017 Mitsubishi Outlander');
    expect(seo.bodyHtml).toContain(
      '2017 Mitsubishi Outlander</a>: from $14,500, one of its best years; 5-star NHTSA crash rating; 8.7 L/100 km. Also 2014.',
    );
    expect(seo.bodyHtml).toContain('Values are our estimates');
    expect(seo.noindex).toBeUndefined();
  });

  it('keeps an empty list out of search', () => {
    expect(bestUsedSeo({ ...LIST, models: [], total: 0 }).noindex).toBe(true);
  });

  it('links only the lists that hold models from the index', () => {
    const seo = bestUsedIndexSeo({
      bodies: ['suvs', 'pickups'],
      budgets: [5000, 15000],
      counts: {
        'suvs-under-5000': 1,
        'suvs-under-15000': 84,
        'pickups-under-5000': 0,
        'pickups-under-15000': 16,
      },
    });
    expect(seo.bodyHtml).toContain('<a href="/best-used/suvs-under-5000">under $5,000</a>');
    expect(seo.bodyHtml).toContain('<a href="/best-used/pickups-under-15000">under $15,000</a>');
    expect(seo.bodyHtml).not.toContain('pickups-under-5000');
  });
});
