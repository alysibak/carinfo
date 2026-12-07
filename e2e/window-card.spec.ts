import { expect, test } from '@playwright/test';
import { gotoReady } from './load';

/**
 * The window card as a seller makes one: from the car's page, what they ask
 * and how to reach them typed in, then printed, on one sheet of letter paper.
 */
test.describe('Window card', () => {
  test('is made from the car page and prints on one sheet', async ({ page }) => {
    await gotoReady(page, '/car/toyota-rav4-2019-rav4-automatic-s8');
    await page.getByRole('link', { name: 'Selling one? Print a window card' }).click();
    await expect(page).toHaveURL(/\/car\/toyota-rav4-2019-rav4-automatic-s8\/window-card$/);

    await page.getByLabel('Asking price').fill('18500');
    await page.getByLabel('How to reach you').fill('Call or text 416-555-0123');
    const card = page.getByRole('article', { name: 'The card, as it prints' });
    await expect(card.getByText('$18,500')).toBeVisible();
    await expect(card.getByText('Call or text 416-555-0123')).toBeVisible();
    await expect(card.getByRole('img', { name: /code to scan/ })).toBeVisible();

    const pdf = await page.pdf({ format: 'Letter' });
    const sheets = pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? [];
    expect(sheets).toHaveLength(1);
  });
});
