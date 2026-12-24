import { expect, test, type Page } from '@playwright/test';
import { gotoReady } from './load';

/**
 * The site for a reader whose browser is in French: it opens in French, and a
 * recall's notice is the one Transport Canada wrote in French. The switch in
 * the header takes the page to English, notices too.
 */
test.use({ locale: 'fr-CA' });

/** The recalls a page lists, opened. */
async function openNotice(page: Page) {
  const recall = page.locator('ol li:has(time)').first();
  await expect(recall).toBeVisible({ timeout: 30_000 });
  await recall.locator('summary').last().click();
  return recall.locator('details[open]');
}

test.describe('In French', () => {
  test('the latest recalls read in French, and in English at the switch', async ({ page }) => {
    await gotoReady(page, '/recalls');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Derniers rappels au Canada' }),
    ).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr-CA');
    const french = await openNotice(page);
    await expect(french.getByText('Correctif')).toBeVisible();
    await expect(french).toContainText(/ (?:le|la|les|des|pourrait|véhicules) /);

    await page.getByRole('banner').getByRole('button', { name: 'English' }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Latest recalls in Canada' }),
    ).toBeVisible();
    const english = await openNotice(page);
    await expect(english.getByText('Remedy')).toBeVisible();
    await expect(english).toContainText(/ (?:the|will|could) /);
  });

  test('a car’s page opens in French, its recalls with it', async ({ page, request }) => {
    const found = await request.post('/api/cars/search', {
      data: { query: '2019 toyota rav4', limit: 1 },
    });
    const { data } = await found.json();
    // The page's data is asked for before the app has drawn anything: in French already.
    const asked = page.waitForRequest((sent) => sent.url().includes('/dashboard'));
    await gotoReady(page, `/car/${data.results[0].id}`);
    expect(new URL((await asked).url()).searchParams.get('lang')).toBe('fr');

    const records = page.locator('#recalls');
    await expect(records.getByRole('heading', { name: 'Rappels au Canada' })).toBeVisible({
      timeout: 60_000,
    });
    const recall = records.getByRole('listitem').first();
    await recall.locator('summary').first().click();
    await expect(recall.getByText('Correctif')).toBeVisible();
    await expect(recall).toContainText(/Rappel de Transports Canada \d{7}/);
  });
});
