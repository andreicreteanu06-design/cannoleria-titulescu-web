import { test, expect } from '@playwright/test';

const only = (name) => ({}, info) => test.skip(info.project.name !== name, `${name} only`);

// The site assistant answers only from what the page and the menu already say. No AI, nothing sent anywhere.
async function ask(page, q) {
  const box = page.locator('[data-assist]');
  const answers = box.locator('.assist-a');
  const before = await answers.count();
  await box.getByLabel('Întrebarea ta').fill(q);
  await box.getByRole('button', { name: 'Întreabă' }).click();
  await expect(answers).toHaveCount(before + 1);
  return answers.last();
}

test.describe('site assistant', () => {
  test.beforeEach(only('desktop'));

  test('opens from the corner, answers the usual questions and closes with Escape', async ({ page }) => {
    const outside = [];
    page.on('request', (r) => { if (!r.url().startsWith('http://localhost:4173')) outside.push(r.url()); });
    await page.goto('/');
    const toggle = page.getByRole('button', { name: 'Întreabă-ne' });
    await toggle.click();
    const box = page.locator('[data-assist]');
    await expect(box).toBeVisible();
    await expect(box.getByLabel('Întrebarea ta')).toBeFocused();

    await box.getByRole('button', { name: 'Care e programul?' }).click();
    await expect(box.locator('.assist-a').last()).toContainText('10:30');

    expect(await (await ask(page, 'cât costă crudo?')).textContent()).toMatch(/Crudo.*62 lei/s);
    await expect(await ask(page, 'aveți ceva cu trufe')).toContainText('Trufe');

    const reserve = await ask(page, 'vreau să rezerv o masă sâmbătă');
    await expect(reserve.getByRole('link', { name: 'Alege ziua și ora' })).toHaveAttribute('href', '#rezervare');
    await expect(reserve).not.toContainText(/confirmat/i);

    await expect((await ask(page, 'unde sunteți?')).getByRole('link', { name: 'Indicații în Google Maps' })).toHaveAttribute('href', /google\.com\/maps\/dir\//);

    const unknown = await ask(page, 'xyzzy plugh');
    await expect(unknown.getByRole('link', { name: '0773 957 224' })).toHaveAttribute('href', 'tel:+40773957224');

    await page.keyboard.press('Escape');
    await expect(box).toBeHidden();
    await expect(toggle).toBeFocused();
    expect(outside).toEqual([]);
  });

  test('answers in the language the visitor chose', async ({ page }) => {
    await page.goto('/?lang=en');
    await page.getByRole('button', { name: 'Ask us' }).click();
    const box = page.locator('[data-assist]');
    await box.getByLabel('Your question').fill('what are your opening hours?');
    await box.getByRole('button', { name: 'Ask', exact: true }).click();
    await expect(box.locator('.assist-a').last()).toContainText('10:30');
    await expect(box.locator('.assist-a').last()).toContainText(/Monday/);
  });
});

test.describe('site assistant on a phone', () => {
  test.beforeEach(only('mobile'));

  test('stays clear of the reserve and call bar', async ({ page }) => {
    await page.goto('/');
    await page.locator('#meniu').scrollIntoViewIfNeeded();
    const bar = page.locator('[data-action-bar]');
    await expect(bar).toBeVisible();
    const a = await page.getByRole('button', { name: 'Întreabă-ne' }).boundingBox();
    const b = await bar.boundingBox();
    expect(a.y + a.height).toBeLessThanOrEqual(b.y);
    expect(a.height).toBeGreaterThanOrEqual(44);
  });
});
