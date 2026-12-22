import { expect, test } from '@playwright/test';
import { gotoReady } from './load';

/**
 * Checking an ad from a screenshot, with the real reader: an ad drawn in the
 * browser the way Marketplace shows one, its screenshot chosen on the page,
 * read on the device, the car named and its price and kilometres checked.
 */
test.describe('Check a car from a screenshot of its ad', () => {
  test('reads a screenshot of an ad and checks the car it names', async ({ page }) => {
    // The reader's 7 MB come first, then the reading itself.
    test.setTimeout(180_000);
    await page.setViewportSize({ width: 430, height: 520 });
    await page.setContent(`<body style="margin:0;padding:24px;background:#fff;color:#111;
      font:400 26px/1.5 Arial, Helvetica, sans-serif">
      <div>Marketplace</div>
      <div style="font-weight:700;font-size:32px">2018 Honda Civic LX Sedan</div>
      <div style="font-weight:700;font-size:30px">CA$16,900</div>
      <div>Listed 3 days ago in Toronto, ON</div>
      <div>Driven 82,000 km</div>
    </body>`);
    const screenshot = await page.screenshot();

    await page.setViewportSize({ width: 1280, height: 900 });
    // The ad check's old address: the Check a car page, its ad screenshot open.
    await gotoReady(page, '/check-ad');
    await expect(page).toHaveURL(/\/vin\?by=ad$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Check a car' })).toBeVisible();
    await page
      .locator('input[type="file"]')
      .setInputFiles({ name: 'ad.png', mimeType: 'image/png', buffer: screenshot });

    await expect(page.getByRole('heading', { level: 2, name: '2018 Honda Civic' })).toBeVisible({
      timeout: 150_000,
    });
    await expect(page.getByRole('textbox', { name: 'Asking price' })).toHaveValue('16,900', {
      timeout: 30_000,
    });
    await expect(page.getByRole('textbox', { name: 'Odometer' })).toHaveValue('82,000');
  });

  test('reads a screenshot taken in dark mode, light text on black', async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width: 430, height: 420 });
    await page.setContent(`<body style="margin:0;padding:24px;background:#18191a;color:#e4e6eb;
      font:400 26px/1.5 Arial, Helvetica, sans-serif">
      <div style="font-weight:700;font-size:32px">2019 Toyota RAV4 LE AWD</div>
      <div style="font-weight:700;font-size:30px">CA$21,495</div>
      <div>Driven 64,210 km</div>
    </body>`);
    const screenshot = await page.screenshot();

    await page.setViewportSize({ width: 1280, height: 900 });
    await gotoReady(page, '/vin?by=ad');
    await page
      .locator('input[type="file"]')
      .setInputFiles({ name: 'ad.png', mimeType: 'image/png', buffer: screenshot });
    await expect(page.getByRole('heading', { level: 2, name: '2019 Toyota RAV4' })).toBeVisible({
      timeout: 150_000,
    });
    await expect(page.getByRole('textbox', { name: 'Asking price' })).toHaveValue('21,495', {
      timeout: 30_000,
    });
  });
});
