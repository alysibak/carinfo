import { appendFileSync } from 'fs';
import { expect, test } from '@playwright/test';

/**
 * The live site's main pages open, each with its own content and none on an
 * error screen, in each browser of playwright.live.config.ts. The pages are
 * opened one after another in one tab, as a visitor goes: after the first,
 * each opens through the site's service worker, as on a phone that has been
 * before.
 */

/** The app's error screens (components/ErrorBoundary.tsx). */
const ERROR_SCREEN =
  /^(Something went wrong|This page didn’t load|No connection|Updating CarInfo)$/;
/** The terminal colours in an error's message. */
const COLOUR = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g');
/**
 * Noise no visitor sees, as the site's own crash reports leave it out
 * (utils/errorReporting.ts): and Safari's words for a request cut off by
 * leaving the page, which the test does at once, its requests often still out.
 * Its older builds said "… due to access control checks", newer ones "Load
 * failed", which Playwright reads with the error's name in front.
 */
const NOISE = /ResizeObserver loop|due to access control checks|^(?:\w+: )?Load failed$/;

const PAGES: Array<[path: string, heading: string | RegExp]> = [
  ['/', 'Compare cars with facts you can check'],
  ['/install', 'Put CarInfo on your phone'],
  ['/vin', 'Check a car'],
  ['/vin?by=ad', 'Check a car'],
  ['/car-seat-check', 'Car seat check'],
  ['/models/toyota/rav4', /RAV4/],
  ['/recalls', 'Latest recalls in Canada'],
  ['/recall-report', /^Recall report \d{4}$/],
  ['/investigations', 'Open investigations'],
  ['/problems', 'Search by problem'],
  ['/years-to-avoid/toyota/rav4', 'Toyota RAV4 years to avoid'],
  ['/best-used/suvs-under-15000', 'Best used SUVs under $15,000'],
  ['/makes', 'Every make, A to Z'],
];

// What failed, in a line each, for the issue the watch opens (only once the
// retry has failed too).
// eslint-disable-next-line no-empty-pattern -- Playwright passes the fixtures first, and none are needed.
test.afterEach(async ({}, testInfo) => {
  if (testInfo.status === testInfo.expectedStatus || testInfo.retry < testInfo.project.retries)
    return;
  const error = (testInfo.error?.message ?? 'failed').replace(COLOUR, '').split('\n')[0];
  appendFileSync('live-failures.md', `- ${testInfo.project.name}: ${testInfo.title}: ${error}\n`);
});

test('the main pages open, none on an error screen', async ({ page }) => {
  const crashes: string[] = [];
  page.on('pageerror', (error) => {
    if (!NOISE.test(error.message)) crashes.push(error.message);
  });
  for (const [path, heading] of PAGES) {
    await test.step(path, async () => {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 }).first()).toContainText(heading);
      await expect(page.getByRole('heading', { level: 1, name: ERROR_SCREEN })).toHaveCount(0);
    });
  }
  expect(crashes, 'uncaught errors in the pages').toEqual([]);
});

test('search finds a model, and its car page opens with its records', async ({ page }) => {
  await page.goto('/search?q=camry&sort=relevance');
  await expect(page.getByRole('link', { name: /Camry/ }).first()).toBeVisible();

  const found = await page.request.get('/api/cars/search?q=camry&limit=1');
  expect(found.ok(), 'the search API answers').toBe(true);
  const id = (await found.json()).data.results[0].id as string;
  await page.goto(`/car/${id}`);
  await expect(page.getByRole('heading', { level: 1 }).first()).toContainText('Camry');
  await expect(page.getByRole('heading', { level: 1, name: ERROR_SCREEN })).toHaveCount(0);
});

test('search engines get pages with their content in the first HTML', async ({
  request,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'Computer Chrome', 'one browser is enough for plain HTML');
  const page = await request.get('/models/toyota/rav4');
  expect(page.status()).toBe(200);
  const html = await page.text();
  expect(html).toMatch(/<h1[^>]*>[^<]*RAV4/);
  expect((await request.get('/api/health')).ok(), 'the API is up').toBe(true);
});
