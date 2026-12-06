import { describe, expect, it } from 'vitest';
import { modelYearsToAvoidSeo, yearsList, yearsToAvoidIndexSeo } from './years-to-avoid-seo.js';
import type { ModelYearsToAvoid, YearsToAvoidIndex } from '../types/years-to-avoid.types.js';

const RAV4: ModelYearsToAvoid = {
  make: 'Toyota',
  name: 'RAV4',
  modelPath: '/models/toyota/rav4',
  page: '/years-to-avoid/toyota/rav4',
  typical: 315,
  weighed: 22,
  avoid: [
    {
      year: 2007,
      path: '/models/toyota/rav4/2007',
      complaints: 1004,
      times: 3.2,
      recalls: 9,
      parts: [
        ['STEERING', 271],
        ['POWER TRAIN', 84],
      ],
      firstOfGeneration: false,
      investigations: [{ id: 'PE24001', subject: 'Loss of steering assist' }],
    },
    {
      year: 2019,
      path: '/models/toyota/rav4/2019',
      complaints: 914,
      times: 2.9,
      parts: [],
      firstOfGeneration: true,
      investigations: [],
    },
  ],
  best: [{ year: 2022, path: '/models/toyota/rav4/2022', complaints: 179, recalls: 3 }],
  tooNew: [{ year: 2026, path: '/models/toyota/rav4/2026', complaints: 61 }],
  years: [],
};

describe('years-to-avoid pages for search engines', () => {
  it('words a list of years as a sentence does', () => {
    expect(yearsList([2007])).toBe('2007');
    expect(yearsList([2007, 2019])).toBe('2007 and 2019');
    expect(yearsList([2007, 2019, 2006])).toBe('2007, 2019 and 2006');
  });

  it('names a model’s years to avoid, and why, in the title, description and page', () => {
    const seo = modelYearsToAvoidSeo(RAV4);
    expect(seo.title).toBe('Toyota RAV4 years to avoid, and the best years to buy');
    expect(seo.canonicalPath).toBe('/years-to-avoid/toyota/rav4');
    expect(seo.description).toContain('the 2007 and 2019 Toyota RAV4');
    expect(seo.description).toContain('3.2× a typical RAV4 year, mostly the steering');
    expect(seo.description).toContain('The best years to buy: 2022.');
    expect(seo.noindex).toBeUndefined();
    expect(seo.bodyHtml).toContain('<h1>Toyota RAV4 years to avoid</h1>');
    expect(seo.bodyHtml).toContain('Transmission and drivetrain (84)');
    expect(seo.bodyHtml).toContain('Under investigation by NHTSA: Loss of steering assist.');
    expect(seo.bodyHtml).toContain('the first year of a new generation');
    expect(seo.bodyHtml).toContain('href="/models/toyota/rav4"');
  });

  it('keeps a model with too few years on record out of search', () => {
    const seo = modelYearsToAvoidSeo({ ...RAV4, weighed: 0, avoid: [], best: [], tooNew: [] });
    expect(seo.noindex).toBe(true);
    expect(seo.description).toMatch(/^Too few years of Toyota RAV4 records/);
  });

  it('says so when no year stands out', () => {
    const seo = modelYearsToAvoidSeo({ ...RAV4, avoid: [] });
    expect(seo.description).toMatch(/^No Toyota RAV4 year stands out/);
  });

  it('lists the worst years on record and every model by make on the index', () => {
    const index: YearsToAvoidIndex = {
      models: [
        {
          make: 'Toyota',
          name: 'RAV4',
          page: RAV4.page,
          avoid: [{ year: 2007, times: 3.2 }],
          best: [2022],
        },
        { make: 'Acura', name: 'NSX', page: '/years-to-avoid/acura/nsx', avoid: [], best: [2022] },
      ],
      worst: [
        {
          make: 'Toyota',
          name: 'Sequoia',
          page: '/years-to-avoid/toyota/sequoia',
          year: 2003,
          complaints: 672,
          times: 39.5,
        },
      ],
    };
    const seo = yearsToAvoidIndexSeo(index);
    expect(seo.canonicalPath).toBe('/years-to-avoid');
    expect(seo.bodyHtml).toContain(
      '2003 Toyota Sequoia</a>: 672 owner complaints, 39.5× a typical Sequoia year',
    );
    expect(seo.bodyHtml).toContain('Toyota RAV4</a>: avoid 2007; best 2022');
    expect(seo.bodyHtml).toContain('Acura NSX</a>: no year to avoid; best 2022');
  });
});
