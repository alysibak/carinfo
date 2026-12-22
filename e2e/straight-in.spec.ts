import { expect, test, type Request } from '@playwright/test';
import { gotoReady } from './load';

/**
 * Pages come straight in: no fade as a page or the phone menu opens; back
 * from a car, its search's results are there at once with no second search;
 * and a car's data is on its way while the mouse rests on its link.
 */
const DASHBOARD = /\/api\/cars\/[^/]+\/dashboard/;
const isSearch = (request: Request) =>
  request.method() === 'POST' && request.url().includes('/api/cars/search');

test('a page shows at once, with no fade', async ({ page }) => {
  await gotoReady(page, '/search?q=civic');
  const fades = await page.evaluate(() =>
    [...document.querySelectorAll('#main-content, #main-content > *')].map(
      (el) => getComputedStyle(el).animationName,
    ),
  );
  expect(fades.length).toBeGreaterThan(1);
  expect(fades.filter((name) => name !== 'none')).toEqual([]);
});

test('the phone menu opens at once', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoReady(page, '/');
  await page.getByRole('button', { name: 'Open menu' }).click();
  // A link only the phone menu holds, and everything round it up to the page.
  const inMenu = page.getByRole('link', { name: 'Find a car in 3 questions' });
  await expect(inMenu).toBeVisible();
  const fades = await inMenu.evaluate((link) => {
    const names: string[] = [];
    for (let el: Element | null = link; el && el !== document.body; el = el.parentElement) {
      names.push(getComputedStyle(el).animationName);
    }
    return names;
  });
  expect(fades.filter((name) => name !== 'none')).toEqual([]);
});

test('back from a car, the results are there at once, with no second search', async ({ page }) => {
  await gotoReady(page, '/search?q=civic');
  const result = page.locator('main a[href^="/car/"]').first();
  await expect(result).toBeVisible();
  const name = (await result.textContent())?.trim() ?? '';
  await result.click();
  // The car's page drawn: till then the search page stays, and back is no return.
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Civic');

  const searches: string[] = [];
  page.on('request', (request) => {
    if (isSearch(request)) searches.push(request.url());
  });
  await page.goBack();
  await expect(page.locator('main a[href^="/car/"]').first()).toHaveText(name);
  // Time for a search the page might start once there: none should come.
  await page.waitForTimeout(500);
  expect(searches).toEqual([]);
});

test('a car’s data is on its way while the mouse rests on its link', async ({ page }) => {
  await gotoReady(page, '/search?q=civic');
  const result = page.locator('main a[href^="/car/"]').first();
  await expect(result).toBeVisible();
  const answered = page.waitForResponse((response) => DASHBOARD.test(response.url()));
  await result.hover();
  await answered;
  // From here no car's data is answered: the page opens on what came while
  // the mouse rested, or not at all.
  await page.route(DASHBOARD, () => {});
  await result.click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Civic');
});
