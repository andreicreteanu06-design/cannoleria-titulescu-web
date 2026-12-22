import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const menu = JSON.parse(readFileSync('data/menu.json', 'utf8'));
const favs = JSON.parse(readFileSync('data/favorites.json', 'utf8')).dishes;
const ITEMS = new Map(menu.chapters.flatMap((c) => c.sections.flatMap((s) => s.items)).map((i) => [i.name, i]));
const only = (...names) => ({}, info) => test.skip(!names.includes(info.project.name), `${names} only`);
const current = (page) => page.locator('#preferate [data-fav].is-current [data-fav-name]').textContent();

test('every favourite is a dish from the printed menu', () => {
  expect(favs).toHaveLength(5);
  for (const f of favs) expect(ITEMS.has(f.name), f.name).toBe(true);
});

test.describe('favourites carousel', () => {
  test.beforeEach(only('desktop', 'mobile'));

  test('sits right under the film and shows each dish with its ingredients, never a price', async ({ page }) => {
    await page.goto('/');
    await page.locator('#preferate').scrollIntoViewIfNeeded(); // built when it is near
    expect(await page.evaluate(() => document.querySelectorAll('main section')[1].id)).toBe('preferate'); // the hero may sit in a pin spacer
    const s = page.locator('#preferate');
    await expect(s.getByRole('heading', { level: 2 })).toBeVisible();
    await expect(s.locator('[data-fav]')).toHaveCount(5);
    for (const f of favs) {
      const card = s.locator('[data-fav]', { has: page.locator('[data-fav-name]', { hasText: f.name }) });
      await expect(card).toHaveCount(1);
      for (const part of ITEMS.get(f.name).desc.split(/, | și /)) await expect(card.locator('[data-fav-ingredients]')).toContainText(part);
      expect(await card.locator('img').evaluate((i) => i.alt.length > 10)).toBe(true);
    }
    await expect(s).not.toContainText(/\blei\b/);
  });

  test('gives each table its own green column', async ({ page }) => {
    await page.goto('/');
    await page.locator('#preferate').scrollIntoViewIfNeeded(); // built when it is near
    await expect(page.locator('#preferate [data-fav-column]')).toHaveCount(5);
    const greens = await page.locator('#preferate [data-fav-column]').evaluateAll((els) => els.map((e) => getComputedStyle(e).backgroundColor));
    expect(greens).toHaveLength(5);
    expect(new Set(greens).size).toBe(5);
    for (const c of greens) { const [r, g, b] = c.match(/\d+/g).map(Number); expect(g, c).toBeGreaterThan(r); expect(g, c).toBeGreaterThan(b); }
  });

  test('shows three dishes in front of the rays and turns on its own', async ({ page }) => {
    await page.goto('/');
    await page.locator('#preferate').scrollIntoViewIfNeeded(); // built when it is near
    await page.locator('#preferate .favs-stage').scrollIntoViewIfNeeded();
    await expect(page.locator('#preferate .fav.is-current')).toHaveCount(1);
    const lit = await page.locator('#preferate [data-fav]').evaluateAll((els) => els.filter((e) => +getComputedStyle(e).opacity > 0.5).length);
    expect(lit).toBe(3);
    await expect(page.locator('#preferate .favs-burst')).toBeVisible();
    // one dish every three seconds: time two turns in a row
    const turnAfter = async () => { const from = await current(page); const t = Date.now(); await expect.poll(() => current(page), { timeout: 6000, intervals: [100] }).not.toBe(from); return Date.now() - t; };
    await turnAfter();
    const gap = await turnAfter();
    expect(gap).toBeGreaterThan(2500);
    expect(gap).toBeLessThan(3600);
    // a mouse resting on the dishes, a click or the arrows must not stop it: the pause button does that
    await page.locator('#preferate .fav.is-current').hover();
    await turnAfter();
    expect(await turnAfter()).toBeLessThan(3600);
    await page.locator('#preferate .fav.is-current .fav-shot').click();
    await page.locator('#preferate').getByRole('button', { name: 'Preparatul următor' }).click();
    await turnAfter();
    expect(await turnAfter()).toBeLessThan(3600);
  });

  test('can be turned by hand and paused', async ({ page }) => {
    await page.goto('/');
    await page.locator('#preferate').scrollIntoViewIfNeeded(); // built when it is near
    const s = page.locator('#preferate');
    await s.scrollIntoViewIfNeeded();
    await s.getByRole('button', { name: 'Oprește rotirea' }).click();
    await expect(s.getByRole('button', { name: 'Pornește rotirea' })).toBeVisible();
    const a = await current(page);
    await s.getByRole('button', { name: 'Preparatul următor' }).click();
    const b = await current(page);
    expect(b).not.toBe(a);
    await page.waitForTimeout(5000);
    expect(await current(page)).toBe(b);
    await s.getByRole('button', { name: 'Preparatul anterior' }).click();
    expect(await current(page)).toBe(a);
  });
});

test.describe('favourites under reduced motion', () => {
  test.beforeEach(only('reduced-motion'));
  test('stays still until asked', async ({ page }) => {
    await page.goto('/');
    await page.locator('#preferate').scrollIntoViewIfNeeded(); // built when it is near
    await page.locator('#preferate').scrollIntoViewIfNeeded();
    const a = await current(page);
    await page.waitForTimeout(5000);
    expect(await current(page)).toBe(a);
    await expect(page.locator('#preferate').getByRole('button', { name: 'Pornește rotirea' })).toBeVisible();
  });
});
