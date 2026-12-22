import { test, expect } from '@playwright/test';

// Cosa ti va: the guest picks tastes; the page answers with dishes from the printed menu that carry them, and why.
const WA = /^https:\/\/wa\.me\/40773957224\?text=/;
const MEAT = /prosciutto|salam|mortadella|speck|guanciale|salsiccia|porchetta|bolognese|vită/i;

test.describe('Cosa ti va', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'desktop only'));

  test('asks first, then shows dishes that carry the chosen taste and says why', async ({ page }) => {
    await page.goto('/meniu');
    const box = page.locator('#gusto');
    await expect(box.locator('[data-pick]')).toHaveCount(0);
    await expect(box.locator('[data-taste-empty]')).toBeVisible();
    await box.getByText('Trufe', { exact: true }).click();
    const cards = box.locator('[data-pick]');
    await expect(cards).toHaveCount(3);
    for (const c of await cards.all()) {
      await expect(c.locator('.pick-desc')).toContainText(/trufe/i);
      await expect(c).toContainText(/\d+ lei/);
      await expect(c.locator('.pick-why')).toContainText('trufe');
    }
  });

  test('leaves out what the guest avoids and keeps to the kind of dish asked for', async ({ page }) => {
    await page.goto('/meniu');
    const box = page.locator('#gusto');
    await box.getByText('Legume', { exact: true }).click();
    await box.locator('legend', { hasText: 'Ce eviți?' }).locator('..').getByText('Carne', { exact: true }).click();
    await box.getByText('Din cuptor', { exact: true }).click();
    const cards = box.locator('[data-pick]');
    await expect(cards.first()).toBeVisible();
    for (const t of await cards.allTextContents()) expect(t).not.toMatch(MEAT);
    await expect(cards.first()).toContainText(/Parmigiana|Cannelloni|Cartofi/);
  });

  test('turns the picks into a table request and opens the book at the first one', async ({ page }) => {
    await page.goto('/meniu');
    const box = page.locator('#gusto');
    await box.getByText('Fistic', { exact: true }).click();
    const first = (await box.locator('.pick-name').first().textContent()).trim();
    const href = await box.getByRole('link', { name: /Rezervă/ }).getAttribute('href');
    expect(href).toMatch(WA);
    expect(decodeURIComponent(href.split('text=')[1])).toContain(first);
    await box.getByRole('button', { name: 'Vezi în meniu' }).click();
    await expect(page.locator('#meniu [data-page]:not([inert]) .dish-name', { hasText: first }).first()).toBeVisible();
  });

  test('a dish asked for while the book is still being made opens once it is ready', async ({ page }) => {
    await page.addInitScript(() => { const load = document.fonts.load.bind(document.fonts); document.fonts.load = async (...a) => { await new Promise((r) => { setTimeout(r, 2500); }); return load(...a); }; }); // the book waits for its fonts
    await page.goto('/meniu');
    const box = page.locator('#gusto');
    await box.getByText('Fistic', { exact: true }).click();
    const first = (await box.locator('.pick-name').first().textContent()).trim();
    await box.getByRole('button', { name: 'Vezi în meniu' }).click();
    await expect(page.locator('#meniu .book')).toHaveCount(0);
    await expect(page.locator('#meniu [data-page]:not([inert]) .dish-name', { hasText: first }).first()).toBeVisible();
  });
});
