import { expect, test, type Page } from '@playwright/test';
import { audit, describeViolations } from './axe';
import { gotoReady } from './load';

/**
 * Automated WCAG 2.2 A/AA checks with axe-core, at desktop and phone widths
 * (2.2 adds the 24px minimum touch-target size, which matters on phones).
 *
 * Every page passes today. Before this suite existed, an audit found 210+
 * violations: body-text contrast below 4.5:1 site-wide (the "est." labels were
 * the least legible text on the page), no main landmark or skip link on the
 * landing page, a heading level skipped on Compare, and back links with no
 * accessible name on phones. This keeps it that way.
 *
 * axe catches roughly a third of WCAG issues — the mechanical ones. It is a
 * floor, not a substitute for keyboard and screen-reader testing.
 *
 * These pages are seen signed in (where the server has accounts); the
 * sign-in pages and the visitor's view of the tools are in accounts.spec.ts.
 */
async function firstCarId(page: Page, query: string): Promise<string> {
  const res = await page.request.get(`/api/cars/search?q=${query}&limit=1`);
  const body = await res.json();
  return body.data.results[0].id;
}

async function firstMultiConfigYear(page: Page, make: string, model: string): Promise<number> {
  const res = await page.request.get(`/api/cars/models/${make}/${model}`);
  const body = await res.json();
  const year = (body.data.years as { year: number; configurations: number }[]).find(
    (row) => row.configurations >= 2,
  );
  if (!year) throw new Error(`no multi-config year for ${make}/${model}`);
  return year.year;
}

/** Each page's violations, all named at once rather than the first page's. */
async function auditPages(page: Page, paths: string[]): Promise<void> {
  const failures: string[] = [];
  for (const path of paths) {
    await gotoReady(page, path);
    const violations = await audit(page);
    if (violations.length) failures.push(`${path}\n${describeViolations(violations)}`);
  }
  expect(failures, failures.join('\n\n')).toEqual([]);
}

const VIEWPORTS = [
  { name: 'desktop', viewport: { width: 1280, height: 900 } },
  { name: 'phone', viewport: { width: 375, height: 812 } },
];

for (const { name, viewport } of VIEWPORTS) {
  test.describe(`accessibility (${name})`, () => {
    // Sections fade in as they scroll into view: mid-fade, axe measured the
    // half-transparent text's contrast. The finished page is what is checked.
    test.use({ viewport, contextOptions: { reducedMotion: 'reduce' } });

    test('core pages have no WCAG A/AA violations', async ({ page }) => {
      const a = await firstCarId(page, 'camry');
      const b = await firstCarId(page, 'accord');
      const modelYear = await firstMultiConfigYear(page, 'honda', 'civic');
      const pages = [
        '/',
        '/search',
        // Results with the filter bar; on a phone, the filter sheet open.
        '/search?q=suv&sort=relevance&nhtsaMin=5',
        '/search?filters=open',
        // A search the most-stolen list answers, with its line above the results.
        '/search?q=most+stolen&sort=relevance',
        '/browse',
        `/car/${a}`,
        `/car/${a}/checklist`,
        `/car/${a}/window-card`,
        // Every year of a model, with its theft and records sections.
        '/models/toyota/rav4',
        // A year with several configurations side by side.
        `/models/honda/civic/${modelYear}`,
        `/compare?cars=${a},${b}`,
        '/collection/goldilocks',
        // The records as feeds, and search by problem.
        '/recalls',
        '/recall-report',
        '/investigations',
        '/problems/transmission?body=suv',
        // Years to avoid: every model's, and one model's with its reasons.
        '/years-to-avoid',
        '/years-to-avoid/toyota/rav4',
        // Best used cars by budget: every list, and one.
        '/best-used',
        '/best-used/suvs-under-15000',
        '/vin',
        '/rental-check',
        '/check-ad',
        '/car-seat-check',
        '/garage',
        '/account',
        '/methodology',
        // Putting the site on a phone: a code to scan at desktop width.
        '/install',
        '/privacy',
        '/terms',
        '/no-such-page',
        // Past the cars: every kind, a kind's makes, a model's year with its records.
        '/vehicles',
        '/motorcycles',
        '/heavy-duty/ford/f-250/2012',
      ];

      await auditPages(page, pages);
    });
  });
}

/**
 * The light theme (Settings, Display), on the pages that draw each kind of
 * text it turns over: grey lines, chips switched on, tables, forms and feeds.
 * Its grey text read 3.5:1 and its switched-on chips 4.4:1 on every page,
 * the grey kept from the dark theme, where it was lifted to read on black.
 */
for (const { name, viewport } of VIEWPORTS) {
  test.describe(`accessibility in the light theme (${name})`, () => {
    test.use({ viewport, contextOptions: { reducedMotion: 'reduce' } });

    test('pages have no WCAG A/AA violations', async ({ page }) => {
      await page.addInitScript(() => {
        localStorage.setItem(
          'carinfo-display',
          JSON.stringify({ state: { theme: 'light', textSize: 'standard' }, version: 0 }),
        );
      });
      const a = await firstCarId(page, 'camry');
      const b = await firstCarId(page, 'accord');

      await gotoReady(page, '/');
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
      await auditPages(page, [
        '/',
        '/search?q=suv&sort=relevance&nhtsaMin=5',
        `/car/${a}`,
        '/models/toyota/rav4',
        `/compare?cars=${a},${b}`,
        '/recalls',
        '/recall-report',
        '/problems/transmission?body=suv',
        '/years-to-avoid/toyota/rav4',
        '/best-used/suvs-under-15000',
        '/vin',
        '/garage',
        '/account',
        '/methodology',
      ]);
    });
  });
}
