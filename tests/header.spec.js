import { test, expect } from '@playwright/test';

const only = (name) => ({}, info) => test.skip(info.project.name !== name, `${name} only`);

// Nothing in the header may cover the Cannoleria sign, at any laptop width.
test.describe('header', () => {
  test.beforeEach(only('desktop'));

  for (const width of [1024, 1100, 1199, 1200, 1280, 1440]) {
    test(`at ${width}px the sign stays whole and clear of every other control`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/');
      const sign = await page.locator('.site-header .wordmark').boundingBox();
      const logo = page.locator('.site-header .wordmark-logo');
      expect(await logo.evaluate((i) => Math.abs(i.getBoundingClientRect().width / i.getBoundingClientRect().height - 480 / 176))).toBeLessThan(0.05);
      const place = await page.locator('.site-header .wordmark-place').boundingBox();
      expect(place.x + place.width).toBeLessThanOrEqual(sign.x + sign.width + 0.5); // Titulescu sits on the sign
      for (const el of await page.locator('.site-header .nav-link, .site-header .nav-cta, .site-header .menu-toggle, .site-header .lang-btn').all()) {
        if (!(await el.isVisible())) continue;
        const b = await el.boundingBox();
        const apart = b.x >= sign.x + sign.width || b.x + b.width <= sign.x;
        expect(apart, `${await el.evaluate((e) => e.className)} over the sign`).toBe(true);
      }
      // a way to every page: the full list, or the menu button that opens it
      const links = page.locator('.site-header .nav-link');
      if (!(await links.first().isVisible())) {
        await page.locator('.site-header .menu-toggle').click();
        await expect(page.locator('#site-menu').getByRole('link', { name: 'Galerie' })).toBeVisible();
      }
      await expect(page.locator('.site-header .nav-cta')).toBeVisible();
    });
  }
});
