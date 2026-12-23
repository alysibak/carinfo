import { expect, test, type Page } from '@playwright/test';
import { MEMBER_STATE } from './global-setup';
import { gotoReady } from './load';

/** The newest car a search finds. */
async function carFor(page: Page, query: string): Promise<string> {
  const res = await page.request.get(`/api/cars/search?q=${encodeURIComponent(query)}&limit=1`);
  return (await res.json()).data.results[0].id;
}

test('cars added to compare from several tabs are all there', async ({ page, context }) => {
  // Each tab held its own list and wrote all of it: only the last car was kept.
  const cars = [];
  for (const query of ['honda civic', 'toyota corolla', 'mazda 3']) {
    cars.push(await carFor(page, query));
  }
  const tabs = [page, await context.newPage(), await context.newPage()];
  for (const [i, tab] of tabs.entries()) await gotoReady(tab, `/car/${cars[i]}`);
  for (const tab of tabs) {
    await tab.getByRole('button', { name: 'Add to compare' }).first().click();
    await expect(tab.getByRole('button', { name: 'In compare' }).first()).toBeVisible();
  }

  await gotoReady(page, '/compare');
  await expect(page).toHaveURL(/cars=/);
  const compared = new URL(page.url()).searchParams.get('cars')!.split(',');
  expect(new Set(compared)).toEqual(new Set(cars));
});

test('a car removed on one device stays removed on the other', async ({ page, browser }) => {
  const status = await (await page.request.get('/api/me/status')).json();
  test.skip(!status.data?.authConfigured, 'accounts are not configured on this server');

  const kept = await carFor(page, 'toyota prius');
  const removed = await carFor(page, 'toyota tundra');
  const save = (carId: string) => page.request.post('/api/me/garage/items', { data: { carId } });
  const remove = (carId: string) => page.request.delete(`/api/me/garage/items/${carId}`);
  const card = (on: Page, carId: string) => on.locator(`a[href="/car/${carId}"]`).first();
  await save(kept);
  await save(removed);

  const other = await browser.newContext({ storageState: MEMBER_STATE });
  try {
    const phone = await other.newPage();
    for (const device of [page, phone]) {
      await gotoReady(device, '/garage');
      await expect(card(device, removed)).toBeVisible();
    }

    await phone
      .getByRole('button', { name: /^Remove the .*Tundra/ })
      .first()
      .click();
    await expect(card(phone, removed)).toHaveCount(0);

    // The first device still had it, and used to send it back to the account.
    await gotoReady(page, '/garage');
    await expect(card(page, kept)).toBeVisible();
    await expect(card(page, removed)).toHaveCount(0);
    await gotoReady(phone, '/garage');
    await expect(card(phone, kept)).toBeVisible();
    await expect(card(phone, removed)).toHaveCount(0);
  } finally {
    await other.close();
    await remove(kept);
    await remove(removed);
  }
});
