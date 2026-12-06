import { expect, test } from '@playwright/test';
import { gotoReady } from './load';

/**
 * The rental check as someone at the counter uses it: a VIN typed (the camera
 * is the VIN page's to test), NHTSA's decoder stood in for (its service is not
 * the site's to test), then the car's own records from the site: red, for a
 * model year with a recall that tells owners to park it outside.
 */
test.describe('Rental check', () => {
  test('answers red for a recall that says to park outside, then readies the next car', async ({
    page,
    request,
  }) => {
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

    await gotoReady(page, '/vin');
    await page.getByRole('link', { name: 'Picking up a rental? Rental check' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Rental check' })).toBeVisible();

    const field = page.getByRole('textbox', { name: /Vehicle identification number/ });
    await field.fill(vin);
    await page.getByRole('button', { name: 'Check', exact: true }).click();
    await expect(
      page.getByRole('heading', { level: 2, name: 'Ask before you take it' }),
    ).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText(/tells owners to park it outside/)).toBeVisible();
    await expect(page.getByText(vin, { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Check another car' }).click();
    await expect(field).toHaveValue('');
    await expect(field).toBeFocused();
  });
});
