import { expect, test } from '@playwright/test';
import { gotoReady } from './load';

/**
 * Putting CarInfo on a phone: an iPhone visitor finds the steps from the
 * home page, Safari's first; a computer gets a code its phone's camera
 * opens; the manifest gives the icon its name, its shortcuts and its icons.
 */
const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';

test.describe('Install on a phone', () => {
  test.describe('on an iPhone', () => {
    test.use({
      userAgent: IPHONE,
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });

    test('the home page leads to Safari’s steps', async ({ page }) => {
      await gotoReady(page, '/');
      await page
        .getByRole('link', { name: /^Put CarInfo on your phone/ })
        .first()
        .click();
      await expect(page).toHaveURL(/\/install$/);
      await expect(
        page.getByRole('heading', { level: 1, name: 'Put CarInfo on your phone' }),
      ).toBeVisible();
      const steps = page.getByRole('region', { name: 'iPhone or iPad, in Safari' });
      await expect(steps.getByText('Add to Home Screen')).toBeVisible();
      // No code to scan: this is the phone.
      await expect(page.getByRole('img', { name: /code that opens/i })).toHaveCount(0);
    });
  });

  test('a computer gets a code that opens the page on a phone', async ({ page }) => {
    await gotoReady(page, '/methodology');
    await page
      .getByRole('contentinfo')
      .getByRole('link', { name: 'Put CarInfo on your phone' })
      .click();
    await expect(page).toHaveURL(/\/install$/);
    await expect(
      page.getByRole('img', { name: 'A code that opens this page on your phone' }),
    ).toBeVisible();
    await expect(
      page.getByRole('region', { name: 'Or install it on this computer' }),
    ).toBeVisible();
    // The home page's install door is for phones only.
    await gotoReady(page, '/');
    await expect(
      page.getByRole('main').getByRole('link', { name: /^Put CarInfo on your phone/ }),
    ).toHaveCount(0);
  });

  test('the manifest names the app and its shortcuts lead somewhere', async ({ page }) => {
    const response = await page.request.get('/site.webmanifest');
    expect(response.ok()).toBe(true);
    const manifest = await response.json();
    expect(manifest).toMatchObject({ id: '/', short_name: 'CarInfo', display: 'standalone' });
    const files = [
      ...manifest.icons.map((icon: { src: string }) => icon.src),
      ...manifest.shortcuts.flatMap((shortcut: { icons: Array<{ src: string }> }) =>
        shortcut.icons.map((icon) => icon.src),
      ),
    ];
    for (const file of new Set(files)) {
      expect((await page.request.get(file)).ok(), file).toBe(true);
    }
    expect(manifest.shortcuts.map((shortcut: { url: string }) => shortcut.url)).toEqual([
      '/vin',
      '/vin?by=ad',
      '/search',
      '/recalls',
      '/garage',
    ]);
    // A screenshot shared from another app opens the ad check (the service worker keeps it).
    expect(manifest.share_target).toMatchObject({
      action: '/check-ad',
      method: 'POST',
      enctype: 'multipart/form-data',
      params: { files: [{ name: 'screenshot', accept: ['image/*'] }] },
    });
  });
});
