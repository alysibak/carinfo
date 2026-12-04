import { describe, expect, it } from 'vitest';
import { problemSeo, problemsIndexSeo } from './problems-seo.js';

describe('problems pages for search engines', () => {
  it('lists every problem with its count and its page', () => {
    const seo = problemsIndexSeo([
      { slug: 'transmission', label: 'Transmission and drivetrain', complaints: 1200, years: 40 },
    ]);
    expect(seo.canonicalPath).toBe('/problems');
    expect(seo.bodyHtml).toContain(
      '<a href="/problems/transmission">Transmission and drivetrain</a>',
    );
    expect(seo.bodyHtml).toContain('1,200 owner complaints over 40 model years');
  });

  it('ranks the model years by the problem, with their pages, and names the leaders', () => {
    const seo = problemSeo(
      {
        area: { slug: 'transmission', label: 'Transmission and drivetrain' },
        matched: 2,
        rows: [
          {
            make: 'Jeep',
            name: 'Cherokee',
            year: 2014,
            path: '/models/jeep/cherokee/2014',
            modelPath: '/models/jeep/cherokee',
            count: 1472,
            total: 2652,
            bodyStyles: ['suv'],
          },
        ],
      },
      'suv',
    );
    expect(seo.title).toBe(
      'Transmission and drivetrain problems in SUVs: the model years with the most complaints',
    );
    expect(seo.description).toContain('2014 Jeep Cherokee lead');
    expect(seo.canonicalPath).toBe('/problems/transmission');
    expect(seo.bodyHtml).toContain('<a href="/models/jeep/cherokee/2014">2014 Jeep Cherokee</a>');
    expect(seo.bodyHtml).toContain('1,472 complaints about it, of 2,652');
  });

  it('names one model’s ranking by the model', () => {
    const seo = problemSeo(
      {
        area: { slug: 'transmission', label: 'Transmission and drivetrain' },
        matched: 1,
        rows: [
          {
            make: 'Toyota',
            name: 'RAV4',
            year: 2002,
            path: '/car/toyota-rav4-2002',
            modelPath: '/models/toyota/rav4',
            count: 376,
            total: 700,
            bodyStyles: ['suv'],
          },
        ],
      },
      undefined,
      'toyota/rav4',
    );
    expect(seo.title).toBe(
      'Toyota RAV4 transmission and drivetrain problems: the years with the most complaints',
    );
    expect(seo.description).toContain('The Toyota RAV4 years owners complained of most');
    expect(seo.description).toContain(': 2002 lead.');
    expect(seo.canonicalPath).toBe('/problems/transmission?model=toyota/rav4');
  });
});
