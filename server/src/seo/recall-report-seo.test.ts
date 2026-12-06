import { describe, expect, it } from 'vitest';
import { recallReportSeo, vehiclesWords } from './recall-report-seo.js';
import type { RecallReport } from '../types/records.types.js';

const REPORT: RecallReport = {
  year: 2025,
  partial: false,
  recalls: 328,
  units: 3184190,
  before: { recalls: 316, units: 2400000, opened: 29 },
  byMonth: [],
  makes: [
    { label: 'Ford', recalls: 97 },
    { label: 'Lincoln', recalls: 43 },
  ],
  models: [{ label: 'Ford F-150', path: '/models/ford/f-150', recalls: 24 }],
  systems: [{ label: 'Seats And Restraints', recalls: 30 }],
  biggest: [
    {
      number: '2025636',
      date: '2025-11-20',
      system: 'Visual System',
      kind: 'safety',
      units: 332486,
      summary: 'Issue: The rear camera image may not display.',
      models: [{ make: 'Hyundai', name: 'Elantra', years: [[2021, 2025]] }],
      moreModels: 3,
    },
  ],
  investigations: { opened: 31, closed: 28, closedWithRecall: 13, latest: [] },
  years: [2026, 2025, 2024],
};

describe('the recall report for search engines', () => {
  it('says a large count of vehicles in words', () => {
    expect(vehiclesWords(3184190)).toBe('3.2 million');
    expect(vehiclesWords(74201)).toBe('74,201');
  });

  it('leads with the year’s count, its most recalled make and model', () => {
    const seo = recallReportSeo(REPORT);
    expect(seo.title).toBe('Recall report 2025: car recalls in Canada');
    expect(seo.canonicalPath).toBe('/recall-report/2025');
    expect(seo.description).toBe(
      '328 recalls in Canada in 2025 for the cars on CarInfo, covering 3.2 million vehicles. The most recalled make: Ford (97). Model: the Ford F-150 (24). NHTSA opened 31 investigations.',
    );
  });

  it('lists the rankings, the biggest recalls and the other years', () => {
    const html = recallReportSeo(REPORT).bodyHtml!;
    expect(html).toContain('<li><a href="/models/ford/f-150">Ford F-150</a>: 24</li>');
    expect(html).toContain('<li>Seats and restraints: 30</li>');
    expect(html).toContain(
      '<a href="/recalls/2025-11#recall-2025636">Recall 2025636</a>: Visibility, 332,486 vehicles in Canada: Hyundai Elantra and 3 more',
    );
    expect(html).toContain('<p>In 2024: 316 recalls, covering 2.4 million vehicles.</p>');
    expect(html).toContain('NHTSA closed 28 investigations in 2025, 13 with a recall.');
    expect(html).toContain(
      '<a href="/recall-report/2026">2026</a>, <a href="/recall-report/2024">2024</a>',
    );
  });

  it('says so far of a year still going, and sets it against the year before to the day', () => {
    const seo = recallReportSeo({
      ...REPORT,
      partial: true,
      before: { recalls: 290, units: 2100000, opened: 27, to: '2024-11-14' },
    });
    expect(seo.description).toContain('in 2025 so far');
    expect(seo.bodyHtml).toContain('<p>By the same day in 2024: 290 recalls, covering 2.1 million');
  });
});
