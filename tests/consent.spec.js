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
    expect(await banner.getByRole('link', { name: 'Politica de cookies' }).evaluate((a) => new URL(a.href).pathname)).toBe('/politica-de-cookies.html');

    await page.locator('footer').scrollIntoViewIfNeeded();
    expect(google).toEqual([]);

    await banner.getByRole('button', { name: 'Refuză toate' }).click();
    await expect(banner).toBeHidden();
    await page.reload();
    await expect(page.locator('[data-consent-banner]')).toBeHidden();
    expect(google).toEqual([]);
  });

  test('a choice older than six months is asked again', async ({ page }) => {
    const stored = (monthsAgo) => JSON.stringify({ version: 1, timestamp: new Date(Date.now() - monthsAgo * 30.5 * 864e5).toISOString(), preferences: { preferences: false, analytics: false, marketing: false } });
    await page.goto('/');
    await page.evaluate((v) => localStorage.setItem('cannoleria_consent_v1', v), stored(1));
    await page.reload();
    await expect(page.locator('[data-consent-banner]')).toBeHidden();
    await page.evaluate((v) => localStorage.setItem('cannoleria_consent_v1', v), stored(7));
    await page.reload();
    await expect(page.locator('[data-consent-banner]')).toBeVisible();
  });

  test('the footer reopens the choice so a visitor can change it', async ({ page }) => {
    await page.goto('/');
    await page.locator('[data-consent-banner]').getByRole('button', { name: 'Acceptă toate' }).click();
    await page.locator('footer').getByRole('button', { name: 'Preferințe cookies' }).click();
    await expect(page.locator('[data-consent-dialog]')).toBeVisible();
  });
});
