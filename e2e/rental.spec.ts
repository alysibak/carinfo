import { expect, test } from '@playwright/test';
import { gotoReady } from './load';

/**
 * Checking a car handed over at a rental counter, by its VIN: typed (the
 * camera is the VIN page's to test), NHTSA's decoder stood in for (its service
 * is not the site's to test), then the car's own records from the site. A
 * model year with a recall that tells owners to park it outside leads with
 * that, in red. The rental check's old address opens the same page.
 */
test.describe('Check a car: a recall that says not to drive it', () => {
  test('leads with a recall that says to park it outside', async ({ page, request }) => {
    const vin = 'KM8K12AA0KU000001';
    const reply = await request.get('/api/cars/hyundai-kona-fwd-2019-kona-automatic-am7');
    expect(reply.ok()).toBe(true);
    const car = (await reply.json()).data;
    await page.route('**/api/vin/**', (route) =>
      route.fulfill({
        json: {
          success: true,
          data: {
            vin,
            decodedClean: true,
            year: 2019,
            make: 'HYUNDAI',
            model: 'Kona',
            engine: {},
            catalog: { cars: [car], basis: 'version' },
          },
        },
      }),
    );

    await gotoReady(page, '/rental-check');
    await expect(page).toHaveURL(/\/vin$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Check a car' })).toBeVisible();

    const field = page.getByRole('textbox', { name: /Vehicle identification number/ });
    await field.fill(vin);
    await page.getByRole('button', { name: 'Decode', exact: true }).click();
    await expect(
      page.getByRole('heading', { level: 3, name: 'A recall says to park it outside' }),
    ).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText(/tells owners to park it outside/)).toBeVisible();
  });
});
