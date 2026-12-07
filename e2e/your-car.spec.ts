import { expect, test } from '@playwright/test';
import { gotoReady } from './load';

/**
 * Your car against the one on the page: said once, on your car's own page,
 * then every other car's page sets itself against it.
 */
test.describe('Your car vs this one', () => {
  test('is said on your car’s page, then shown on another’s', async ({ page }) => {
    await gotoReady(page, '/car/toyota-corolla-2014-corolla-automatic-variable-gear-ratios');
    const mine = page.getByRole('region', { name: 'Your car vs this one' });
    await mine.getByRole('button', { name: 'This is my car' }).click();
    await expect(mine.getByText(/This is your car/)).toBeVisible();

    await gotoReady(page, '/car/toyota-rav4-2019-rav4-automatic-s8');
    const against = page.getByRole('region', { name: 'Against your 2014 Toyota Corolla' });
    await expect(against.getByText(/\$[\d,]+ (?:more|less) a year|The same/).first()).toBeVisible({
      timeout: 30_000,
    });
    await expect(against.getByRole('link', { name: 'Your car’s page' })).toHaveAttribute(
      'href',
      '/car/toyota-corolla-2014-corolla-automatic-variable-gear-ratios',
    );
  });
});
