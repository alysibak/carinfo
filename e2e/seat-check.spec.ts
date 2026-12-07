import { expect, test } from '@playwright/test';
import { gotoReady } from './load';

/**
 * The car seat check with the real reader and the real records: a seat's
 * label drawn as makers print them, bilingual, photographed, read on the
 * device, its model found among Transport Canada's recalls, and its date
 * checked.
 */
test.describe('Car seat check', () => {
  test('reads a seat’s label and finds its recall, and that it is past its date', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width: 520, height: 360 });
    await page.setContent(`<body style="margin:0;padding:22px;background:#fff;color:#111;
      font:400 22px/1.45 Arial, Helvetica, sans-serif">
      <div style="font-weight:700;font-size:28px">GRACO SnugRide</div>
      <div>Model No./No. de modèle: 8442LMELCA</div>
      <div>Date of Manufacture/Date de fabrication: 2002/11/05</div>
      <div style="font-weight:700">DO NOT USE AFTER 2010/11/05</div>
    </body>`);
    const photo = await page.screenshot();

    await page.setViewportSize({ width: 1280, height: 900 });
    await gotoReady(page, '/car-seats');
    await page.getByRole('link', { name: /Check your seat from a photo of its label/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Car seat check' })).toBeVisible();
    // The maker list is in before the photo is read.
    await expect(page.getByRole('option', { name: 'Graco' })).toBeAttached();
    await page
      .locator('input[type="file"]:not([capture])')
      .setInputFiles({ name: 'label.png', mimeType: 'image/png', buffer: photo });

    await expect(
      page.getByRole('heading', { level: 2, name: /^\d+ recalls? on file for this seat$/ }),
    ).toBeVisible({ timeout: 150_000 });
    await expect(page.getByText(/^Expired November 5, 2010/)).toBeVisible();
    await expect(page.getByLabel('Model number or name')).toHaveValue('8442LMELCA');
  });
});
