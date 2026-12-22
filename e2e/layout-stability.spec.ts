import { expect, test, type Page } from '@playwright/test';
import { gotoReady } from './load';

/**
 * Cumulative Layout Shift on the pages that load data after first paint.
 *
 * Google counts CLS above 0.1 against a page. The dossier measured 0.20 and
 * compare 0.13 on a phone: the footer sat on screen while data loaded, then
 * jumped. Search measured 0.17 from a status line mounting inside the sticky
 * header. All are ~0 now; this keeps them under the threshold.
 */
const GOOD_CLS = 0.1;

/** Pages already watching for shifts: a second watcher would count each shift twice. */
const watching = new WeakSet<Page>();

async function measureCls(page: Page, path: string): Promise<number> {
  if (!watching.has(page)) await watchShifts(page);
  await gotoReady(page, path);
  // Late-arriving content (suggestions, similar cars) shifts after idle, too.
  await page.waitForTimeout(1000);
  return page.evaluate(() => (window as unknown as { __cls: number }).__cls);
}

async function watchShifts(page: Page): Promise<void> {
  watching.add(page);
  await page.addInitScript(() => {
    (window as unknown as { __cls: number }).__cls = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as unknown as Array<{
        value: number;
        hadRecentInput: boolean;
      }>) {
        if (!entry.hadRecentInput) (window as unknown as { __cls: number }).__cls += entry.value;
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });
}

test.describe('layout stability (phone)', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('data-driven pages stay under the CLS threshold', async ({ page }) => {
    const res = await page.request.get('/api/cars/search?q=civic&limit=1');
    const id = (await res.json()).data.results[0].id;
    const modelRes = await page.request.get('/api/cars/models/honda/civic');
    const year = (
      (await modelRes.json()).data.years as { year: number; configurations: number }[]
    ).find((row) => row.configurations >= 2)!.year;

    for (const path of [
      `/car/${id}`,
      `/compare?cars=${id}`,
      '/search?q=toyota',
      `/models/honda/civic/${year}`,
      // Past the cars: a kind's makes, a make's models, a model's recalls by year.
      '/motorcycles',
      '/motorcycles/harley-davidson',
      '/motorcycles/harley-davidson/street-glide/2014',
    ]) {
      const cls = await measureCls(page, path);
      expect(cls, `CLS on ${path}`).toBeLessThan(GOOD_CLS);
    }
  });
});

/**
 * The record pages draw before their data comes: each problem's count, the
 * months on Recalls, the report's totals and a model's worst years came in
 * after the first paint and pushed the page down. With a network's delay,
 * one problem's page measured 0.36 at desktop width, the recall report 0.23
 * on a phone and a model's years to avoid 0.20. Here the API answers late, as
 * it does away from localhost, and these pages must hardly move at all.
 */
const STEADY_CLS = 0.02;
const SLOW_PAGES = [
  '/problems',
  '/problems/engine',
  '/recalls',
  '/recall-report',
  '/years-to-avoid/honda/civic',
];

for (const { name, viewport } of [
  { name: 'phone', viewport: { width: 390, height: 844 } },
  { name: 'desktop', viewport: { width: 1280, height: 800 } },
]) {
  test.describe(`layout stability on a slow connection (${name})`, () => {
    test.use({ viewport });

    test('record pages hold still while their data comes', async ({ page }) => {
      await page.route('**/api/**', async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 400));
        await route.continue();
      });
      const moved: string[] = [];
      for (const path of SLOW_PAGES) {
        const cls = await measureCls(page, path);
        if (cls >= STEADY_CLS) moved.push(`${path}: ${cls.toFixed(3)}`);
      }
      expect(moved, `CLS of ${STEADY_CLS} or more`).toEqual([]);
    });
  });
}
