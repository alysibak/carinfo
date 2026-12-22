import { expect, test } from '@playwright/test';
import { gotoReady } from './load';

/**
 * Your car among the alternatives: said once, on your car's own page, then
 * it leads every other car page's list, with how it differs.
 */
test.describe('Your car', () => {
  test('is said on its own page, then leads another’s alternatives', async ({ page }) => {
    await gotoReady(page, '/car/toyota-corolla-2014-corolla-automatic-variable-gear-ratios');
    await page.getByRole('button', { name: 'This is my car' }).click();
    await expect(page.getByRole('button', { name: 'Not my car' })).toBeVisible();

    await gotoReady(page, '/car/toyota-rav4-2019-rav4-automatic-s8');
    const first = page.locator('#similar li').first();
    await expect(first).toContainText('Your car', { timeout: 30_000 });
    await expect(first.getByRole('link')).toHaveAttribute(
      'href',
      '/car/toyota-corolla-2014-corolla-automatic-variable-gear-ratios',
    );
  });
});
