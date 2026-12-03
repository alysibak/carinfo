import { describe, expect, it } from 'vitest';
import { investigationsSeo, monthName, noticeLead, recallsSeo } from './records-seo.js';
import type { RecallFeedItem } from '../types/records.types.js';

const recall: RecallFeedItem = {
  number: '2026531',
  date: '2026-10-29',
  system: 'Steering',
  kind: 'safety',
  units: 42868,
  summary:
    'Issue: \nOn certain vehicles, a software problem could cause the steering to fail. This happens rarely. \n\nSafety Risk: \nA crash. \n\nCorrective Actions: \nDealers will update it.',
  models: [
    { make: 'Acura', name: 'MDX', years: [[2022, 2024]], path: '/models/acura/mdx' },
    {
      make: 'Acura',
      name: 'RLX',
      years: [
        [2014, 2014],
        [2016, 2016],
      ],
    },
  ],
  moreModels: 2,
};

describe('records pages for search engines', () => {
  it('names months and a notice’s first sentence', () => {
    expect(monthName('2026-11')).toBe('November 2026');
    expect(noticeLead(recall.summary)).toBe(
      'On certain vehicles, a software problem could cause the steering to fail.',
    );
    // Older notices: one paragraph, its remedy after "Correction:".
    expect(noticeLead('THE FUEL PUMP COULD FAIL. CORRECTION: DEALERS WILL REPLACE IT.')).toBe(
      'THE FUEL PUMP COULD FAIL.',
    );
    expect(noticeLead('Correction: none.')).toBe('');
  });

  it('lists a month’s recalls with their models’ pages, and the months either side', () => {
    const seo = recallsSeo({
      month: '2026-10',
      recalls: [recall],
      months: [
        { month: '2026-11', count: 3 },
        { month: '2026-10', count: 1 },
        { month: '2026-09', count: 5 },
      ],
      asOf: '2026-12-02',
    });
    expect(seo.title).toBe('Car recalls in Canada, October 2026');
    expect(seo.canonicalPath).toBe('/recalls/2026-10');
    expect(seo.description).toContain('1 recall Transport Canada issued in October 2026');
    expect(seo.description).toContain('Acura MDX and Acura RLX');
    expect(seo.bodyHtml).toContain('<a href="/models/acura/mdx">2022–2024 Acura MDX</a>');
    expect(seo.bodyHtml).toContain('<li>2014, 2016 Acura RLX</li>');
    expect(seo.bodyHtml).toContain('<li>and 2 more models</li>');
    expect(seo.bodyHtml).toContain('42,868 in Canada');
    expect(seo.bodyHtml).toContain('<a href="/recalls/2026-09">September 2026</a>');
    expect(seo.bodyHtml).toContain('<a href="/recalls/2026-11">November 2026</a>');
  });

  it('heads the latest recalls with the newest date', () => {
    const seo = recallsSeo({ recalls: [recall], months: [{ month: '2026-10', count: 1 }] });
    expect(seo.canonicalPath).toBe('/recalls');
    expect(seo.description).toContain('latest October 29, 2026');
  });

  it('lists the open investigations and what came of the closed ones', () => {
    const seo = investigationsSeo({
      open: [
        {
          id: 'EA26007',
          kind: 'EA',
          opened: '2026-11-13',
          component: 'ELECTRICAL SYSTEM',
          subject: 'NO RESTART AFTER AUTO START/STOP ENGAGES',
          models: [
            { make: 'Acura', name: 'MDX', years: [[2024, 2026]], path: '/models/acura/mdx' },
          ],
          moreModels: 0,
        },
      ],
      closed: [
        {
          id: 'PE25001',
          kind: 'PE',
          opened: '2025-01-10',
          closed: '2026-03-02',
          recall: '26V101000',
          component: 'AIR BAGS',
          subject: 'Inflator rupture',
          models: [],
          moreModels: 0,
        },
      ],
    });
    expect(seo.canonicalPath).toBe('/investigations');
    expect(seo.description).toContain('1 defect investigations NHTSA has open');
    expect(seo.bodyHtml).toContain('Engineering analysis EA26007');
    expect(seo.bodyHtml).toContain('<a href="/models/acura/mdx">2024–2026 Acura MDX</a>');
    expect(seo.bodyHtml).toContain('led to recall 26V101000');
    expect(seo.bodyHtml).toContain('<h2>Closed in the last year</h2>');
  });
});
