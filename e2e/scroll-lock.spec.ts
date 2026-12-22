import { devices, expect, test, type Page } from '@playwright/test';
import { gotoReady } from './load';

/**
 * Open menus hold the page still, and small panels stay with their button.
 *
 * Every lock set `overflow: hidden` on <body>, which index.css's clipped
 * <html> kept from reaching the window: the page scrolled under the open
 * phone menu, filter sheet and dialogs, and the sticky header, now stuck to
 * <body>, scrolled off with it. The sort list had no lock at all and trailed
 * after its button. The "?" panels opened off the edge of a phone's screen
 * and hung where they were while the page scrolled away.
 */

const scrollY = (page: Page) => page.evaluate(() => Math.round(window.scrollY));

/** A finger's drag, `dy` pixels up the screen (the page scrolls down). */
async function drag(page: Page, x: number, y: number, dy: number) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let step = 1; step <= 10; step++) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x, y: y - (dy * step) / 10 }],
    });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
  await page.waitForTimeout(400);
}

test.describe('on a computer', () => {
  test('the sort list holds the page still and scrolls only itself', async ({ page }) => {
    await gotoReady(page, '/search?q=suv');
    const sort = page.getByRole('button', { name: /Sort results/ });
    await sort.click();
    const list = page.getByRole('listbox');
    await expect(list).toBeVisible();
    const at = (await list.boundingBox())!;

    // Over the results, then inside the list past its end.
    await page.mouse.move(900, 700);
    await page.mouse.wheel(0, 400);
    await page.mouse.move(at.x + 20, at.y + 20);
    for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 200);
    await page.waitForTimeout(400);
    expect(await scrollY(page)).toBe(0);
    await expect(list).toBeVisible();
    expect((await list.boundingBox())!.y).toBe(at.y);

    // A click elsewhere shuts it, and the page scrolls again.
    await page.mouse.click(1100, 160);
    await expect(list).toBeHidden();
    await page.mouse.move(900, 600);
    await page.mouse.wheel(0, 300);
    await expect.poll(() => scrollY(page)).toBeGreaterThan(0);
  });
});

test.describe('on a phone', () => {
  const { defaultBrowserType: _browser, ...pixel } = devices['Pixel 7'];
  void _browser;
  test.use(pixel);

  test('the open menu holds the page and the header still', async ({ page }) => {
    await gotoReady(page, '/search?q=suv');
    await page.getByRole('button', { name: 'Open menu' }).click();
    const height = page.viewportSize()!.height;
    // On the header, then on the tab bar: the menu covers the rest.
    await drag(page, 120, 25, 300);
    await drag(page, 120, height - 20, 300);
    expect(await scrollY(page)).toBe(0);
    expect(await page.locator('header').evaluate((el) => el.getBoundingClientRect().top)).toBe(0);

    await page.getByRole('button', { name: 'Close menu' }).click();
    await drag(page, 200, height / 2 + 100, 300);
    expect(await scrollY(page)).toBeGreaterThan(0);
  });

  test('the search suggestions close at a finger on the page', async ({ page }) => {
    await gotoReady(page, '/search?q=suv');
    await page.getByRole('combobox', { name: 'Search cars' }).tap();
    const list = page.getByRole('listbox');
    // Its full height, with the suggestions in: a drag under the list while
    // it loads could land on it once they came.
    await expect(list.getByRole('option').first()).toBeVisible();
    // On the results under the list: a drag starts no mousedown, and the
    // list stayed open over the page scrolling beneath it.
    const box = (await list.boundingBox())!;
    await drag(page, 200, box.y + box.height + 150, 100);
    await expect(list).toBeHidden();
  });

  test('the "?" panels open on the screen and close when it scrolls', async ({ page }) => {
    const res = await page.request.get('/api/cars/search?q=civic&limit=1');
    const id = (await res.json()).data.results[0].id;
    await gotoReady(page, `/car/${id}`);
    const width = page.viewportSize()!.width;
    const buttons = page.getByRole('button', { name: 'Explain this spec' });
    const count = Math.min(await buttons.count(), 6);
    expect(count).toBeGreaterThan(0);

    for (let i = 0; i < count; i++) {
      const button = buttons.nth(i);
      if (!(await button.isVisible())) continue;
      await button.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await button.click();
      const panel = page.getByRole('dialog');
      await expect(panel).toBeVisible();
      const box = (await panel.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);

      // A tap on its text keeps it; a scroll of the page shuts it.
      await page.mouse.click(box.x + 10, box.y + 10);
      await expect(panel).toBeVisible();
      await drag(page, width / 2, 400, 100);
      await expect(panel).toBeHidden();
    }
  });
});
