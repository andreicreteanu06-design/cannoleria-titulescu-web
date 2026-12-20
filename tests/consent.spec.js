import { test, expect } from '@playwright/test';

// The other spec files start with a stored choice (playwright.config.js), so the banner stays out of their way.
// Here the visitor arrives for the first time.
test.use({ storageState: { cookies: [], origins: [] } });

const only = (name) => ({}, info) => test.skip(info.project.name !== name, `${name} only`);

test.describe('cookie banner on the home page', () => {
  test.beforeEach(only('desktop'));

  test('asks on the first visit and nothing reaches Google until the visitor agrees', async ({ page }) => {
    const google = [];
    page.on('request', (r) => { if (/google\.com/.test(r.url())) google.push(r.url()); });
    await page.goto('/');
    const banner = page.locator('[data-consent-banner]');
    await expect(banner).toBeVisible();
    await expect(banner.getByRole('button', { name: 'Acceptă toate' })).toBeVisible();
    await expect(banner.getByRole('button', { name: 'Refuză toate' })).toBeVisible();
    await expect(banner.getByRole('link', { name: 'Politica de cookies' })).toHaveAttribute('href', 'politica-de-cookies.html');

    await page.locator('#contact').scrollIntoViewIfNeeded();
    await expect(page.locator('#contact [data-map-facade]')).toBeVisible();
    await expect(page.locator('#contact iframe')).toHaveCount(0);
    expect(google).toEqual([]);

    await banner.getByRole('button', { name: 'Refuză toate' }).click();
    await expect(banner).toBeHidden();
    await page.reload();
    await expect(page.locator('[data-consent-banner]')).toBeHidden();
    expect(google).toEqual([]);
  });

  test('the map loads on its own button, or for everyone who accepted', async ({ page }) => {
    await page.goto('/');
    await page.locator('[data-consent-banner]').getByRole('button', { name: 'Refuză toate' }).click();
    await page.locator('#contact').getByRole('button', { name: 'Încarcă harta' }).click();
    await expect(page.locator('#contact iframe')).toHaveAttribute('title', /Hartă/);

    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.locator('[data-consent-banner]').getByRole('button', { name: 'Acceptă toate' }).click();
    await expect(page.locator('#contact iframe')).toHaveAttribute('title', /Hartă/);
  });

  test('the footer reopens the choice so a visitor can change it', async ({ page }) => {
    await page.goto('/');
    await page.locator('[data-consent-banner]').getByRole('button', { name: 'Acceptă toate' }).click();
    await page.locator('#contact').getByRole('button', { name: 'Preferințe cookies' }).click();
    await expect(page.locator('[data-consent-dialog]')).toBeVisible();
  });
});
