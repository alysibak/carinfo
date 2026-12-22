import { expect, test } from '@playwright/test';
import { gotoReady } from './load';

/**
 * The records as a buyer reaches them: search by problem down to a model
 * year, the latest recalls and a month's, the year's recall report, NHTSA's
 * open investigations, and a model page's verdict on which year to buy.
 */
test.describe('Records', () => {
  test('search by problem ranks model years and opens one', async ({ page }) => {
    await gotoReady(page, '/problems');
    await expect(page.getByRole('heading', { level: 1, name: 'Search by problem' })).toBeVisible();
    await page
      .getByRole('navigation', { name: 'Problems' })
      .getByRole('link', { name: /^Transmission and drivetrain/ })
      .click();
    await expect(page).toHaveURL(/\/problems\/transmission$/);
    // The ranking for SUVs, not the one on screen before it arrives.
    const ranked = page.waitForResponse(
      (response) =>
        response.url().includes('/api/problems/transmission') &&
        response.url().includes('body=suv'),
    );
    await page.getByRole('button', { name: 'SUV', exact: true }).click();
    await expect(page).toHaveURL(/\/problems\/transmission\?body=suv$/);
    await ranked;

    const ranking = page.getByRole('region', { name: /Most complaints about the transmission/ });
    const first = ranking.getByRole('listitem').first().getByRole('link').first();
    await expect(first).toBeVisible({ timeout: 30_000 });
    const name = (await first.textContent())!.trim();
    await first.click();
    await expect(page).toHaveURL(/\/(models|car)\//);
    // The model year's own page, "2015 Jeep Cherokee", or its one version's.
    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      name.split(' ').slice(0, 2).join(' '),
      { timeout: 30_000 },
    );
  });

  test('a search for a model’s problems leads to its years ranked by them', async ({ page }) => {
    await gotoReady(page, '/search?q=rav4+transmission+problems');
    const link = page.getByRole('link', {
      name: 'Which Toyota RAV4 years owners complained of most about the transmission and drivetrain',
    });
    await expect(link).toBeVisible({ timeout: 60_000 });
    await link.click();
    await expect(page).toHaveURL(/\/problems\/transmission\?model=toyota\/rav4$/);
    const ranking = page.getByRole('region', { name: /Which Toyota RAV4 years/ });
    const rows = ranking.getByRole('listitem');
    await expect(rows.first()).toBeVisible({ timeout: 30_000 });
    for (const name of await rows.getByRole('link').allTextContents()) {
      if (name !== 'Every year') expect(name).toMatch(/Toyota RAV4/);
    }
  });

  test('the latest recalls, then a month of them', async ({ page }) => {
    await gotoReady(page, '/recalls');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Latest recalls in Canada' }),
    ).toBeVisible();
    const recall = page.locator('ol li:has(time)').first();
    await expect(recall).toBeVisible({ timeout: 30_000 });
    await expect(recall.getByRole('heading', { level: 3 })).not.toBeEmpty();

    const months = page.getByRole('navigation', { name: 'Months' });
    const month = months.getByRole('link').nth(1);
    const href = (await month.getAttribute('href'))!;
    await month.click();
    await expect(page).toHaveURL(new RegExp(`${href}$`));
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Recalls in Canada, ');
    await expect(page.locator('ol li:has(time)').first()).toBeVisible({ timeout: 30_000 });
  });

  test('the open investigations, by make', async ({ page }) => {
    await gotoReady(page, '/investigations');
    const open = page.getByRole('region', { name: 'Open' });
    await expect(open.getByRole('heading', { level: 3 }).first()).toBeVisible({ timeout: 30_000 });
    const all = await open.getByRole('heading', { level: 3 }).count();
    const make = page.getByRole('combobox', { name: 'Make' });
    const choice = await make.locator('option').nth(1).getAttribute('value');
    await make.selectOption(choice!);
    await expect
      .poll(() => open.getByRole('heading', { level: 3 }).count())
      .toBeLessThanOrEqual(all);
  });

  test('a search for a model’s years to avoid leads to its page', async ({ page }) => {
    await gotoReady(page, '/search?q=honda+civic+years+to+avoid');
    const link = page.getByRole('link', { name: 'Honda Civic years to avoid' });
    await expect(link).toBeVisible({ timeout: 60_000 });
    await link.click();
    await expect(page).toHaveURL(/\/years-to-avoid\/honda\/civic$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Honda Civic');
  });

  test('a model page says which year to buy', async ({ page }) => {
    await gotoReady(page, '/models/toyota/rav4');
    const verdict = page.getByRole('region', { name: 'Which year to buy' });
    await expect(verdict).toBeVisible({ timeout: 60_000 });
    await expect(verdict.getByRole('heading', { name: 'Best bets' })).toBeVisible();
  });

  test('a model’s verdict leads to why its years are ones to avoid', async ({ page }) => {
    await gotoReady(page, '/models/toyota/rav4');
    const verdict = page.getByRole('region', { name: 'Which year to buy' });
    await verdict.getByRole('link', { name: 'Why these years' }).click({ timeout: 60_000 });
    await expect(page).toHaveURL(/\/years-to-avoid\/toyota\/rav4$/);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Toyota RAV4 years to avoid' }),
    ).toBeVisible();
    const avoid = page.getByRole('region', { name: 'Years to avoid' });
    await expect(avoid.getByText('What owners complained of').first()).toBeVisible();

    await page.getByRole('link', { name: 'Every model’s years to avoid' }).click();
    await expect(page).toHaveURL(/\/years-to-avoid$/);
    await page.getByRole('searchbox', { name: 'Find a model' }).fill('civic');
    const every = page.getByRole('region', { name: 'Every model' });
    await every.getByRole('link', { name: 'Civic' }).first().click();
    await expect(page).toHaveURL(/\/years-to-avoid\/honda\/civic$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Honda Civic');
  });

  test('the recall report: the latest year, another year, then a month from its bar', async ({
    page,
  }) => {
    await gotoReady(page, '/recalls');
    await page
      .getByRole('navigation', { name: 'Recalls' })
      .getByRole('link', { name: 'By year' })
      .click();
    await expect(page).toHaveURL(/\/recall-report$/);
    await expect(
      page.getByRole('heading', { level: 1, name: /^Recall report \d{4}$/ }),
    ).toBeVisible({ timeout: 30_000 });
    const makes = page.getByRole('region', { name: 'Most recalled makes' });
    await expect(makes.getByRole('listitem').first()).toBeVisible();

    const chip = page.getByRole('navigation', { name: 'Years' }).getByRole('link').nth(1);
    const year = (await chip.textContent())!.trim();
    await chip.click();
    await expect(page).toHaveURL(new RegExp(`/recall-report/${year}$`));
    await expect(
      page.getByRole('heading', { level: 1, name: `Recall report ${year}` }),
    ).toBeVisible();

    await page
      .getByRole('region', { name: 'Recalls by month' })
      .getByRole('link', { name: new RegExp(`^March ${year}: `) })
      .click();
    await expect(page).toHaveURL(new RegExp(`/recalls/${year}-03$`));
    await expect(
      page.getByRole('heading', { level: 1, name: `Recalls in Canada, March ${year}` }),
    ).toBeVisible();
  });

  test('best used cars by budget: every list, then one, then another budget', async ({ page }) => {
    await gotoReady(page, '/best-used');
    const table = page.getByRole('table', { name: 'Every list, by body and budget' });
    await table
      .getByRole('row', { name: /SUVs/ })
      .getByRole('link')
      .nth(2)
      .click({ timeout: 60_000 });
    await expect(page).toHaveURL(/\/best-used\/suvs-under-15000$/);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Best used SUVs under $15,000' }),
    ).toBeVisible();
    const first = page.getByRole('main').locator('ol > li').first();
    await expect(first.getByRole('link').first()).toBeVisible({ timeout: 30_000 });
    await expect(first).toContainText('from $');

    await page
      .getByRole('list', { name: 'Budget' })
      .getByRole('link', { name: 'under $25,000' })
      .click();
    await expect(page).toHaveURL(/\/best-used\/suvs-under-25000$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('$25,000');
  });
});
