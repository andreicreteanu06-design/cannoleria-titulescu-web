import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const dict = (l) => JSON.parse(readFileSync(`data/i18n/${l}.json`, 'utf8'));
const only = (name) => ({}, info) => test.skip(info.project.name !== name, `${name} only`);
const switcher = (page) => page.getByRole('banner').getByRole('button', { name: /^(Limba|Language|Lingua):/ });

// Walk the site the way a reader does: every page, the menu book and the taste picks, the planner up to the booked table.
const PATHS = ['/', '/povestea', '/meniu', '/evenimente', '/galerie', '/contact'];
async function visitEverything(page, lang) {
  const missing = new Set();
  for (const path of PATHS) {
    await page.goto(`${path}?lang=${lang}`);
    if (path === '/meniu') {
      await page.locator('[data-book-open]').click();
      await page.locator('#gusto input[value="trufe"]').check({ force: true });
      await expect(page.locator('#gusto [data-pick]').first()).toBeVisible();
    }
    if (path === '/') {
      await page.locator('#preferate').scrollIntoViewIfNeeded();
      await expect(page.locator('[data-fav]').first()).toBeAttached();
      await page.locator('#rezervare').scrollIntoViewIfNeeded();
      await page.locator('[data-planner] [data-slot]').first().click();
      await page.locator('[data-planner] [data-go]').click();
      await expect(page.locator('#pl-name')).toBeVisible();
      await page.locator('#pl-name').fill('Ioana');
      await page.locator('#pl-email').fill('ioana@example.com');
      await page.route('https://script.google.com/**', (r) => r.abort()); // a test never books for real
      await page.locator('[data-planner]').evaluate((el) => { el.dataset.bookingUrl = ''; });
      await page.locator('.planner-send').click(); // no booking address: the note that points to WhatsApp
      await expect(page.locator('[data-error]')).not.toBeEmpty();
      const booking = 'https://script.google.com/macros/s/TEST/exec';
      await page.route(booking, (r) => r.fulfill({ headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: '{"ok":true,"status":"confirmed"}' }));
      await page.locator('[data-planner]').evaluate((el, u) => { el.dataset.bookingUrl = u; }, booking);
      await page.locator('.planner-send').click();
      await expect(page.locator('.planner-sent')).toBeVisible();
    }
    for (const m of await page.evaluate(() => [...window.__i18nMissing])) missing.add(`${path}: ${m}`);
  }
  return [...missing];
}

test.describe('language switcher', () => {
  test('sits in the top-right corner, with a flag for each language, in the site fonts', async ({ page }, info) => {
    test.skip(info.project.name === 'reduced-motion', 'layout covered by the other two');
    await page.goto('/');
    const btn = switcher(page);
    await expect(btn).toHaveAccessibleName('Limba: Română');
    const box = await btn.boundingBox();
    const vw = page.viewportSize().width;
    expect(box.x + box.width).toBeGreaterThan(vw - 140);
    expect(box.y).toBeLessThan(40);
    expect(box.height).toBeGreaterThanOrEqual(44);
    await expect(btn.locator('svg.flag')).toHaveCount(1);

    await btn.click();
    await expect(btn).toHaveAttribute('aria-expanded', 'true');
    const options = page.getByRole('banner').locator('[data-lang-list] a');
    await expect(options).toHaveText(['Română', 'English', 'Italiano']);
    for (const o of await options.all()) await expect(o.locator('svg.flag')).toHaveCount(1);
    const bodyFont = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
    for (const el of [btn, options.first()]) expect(await el.evaluate((e) => getComputedStyle(e).fontFamily)).toBe(bodyFont);

    await page.keyboard.press('Escape');
    await expect(btn).toHaveAttribute('aria-expanded', 'false');
    await expect(btn).toBeFocused();
  });

  test('turns the whole page into English and remembers the choice', async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop', 'desktop only');
    const en = dict('en');
    await page.goto('/');
    await switcher(page).click();
    await page.getByRole('link', { name: 'English' }).click();
    await expect(page).toHaveURL(process.env.SITE_DIR === 'dist' ? /\/en\/$/ : /[?&]lang=en/); // the built site has a page per language
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(switcher(page)).toHaveAccessibleName('Language: English');
    await expect(page.locator('.skip-link')).toHaveText(en['Sari la conținut']);
    await expect(page.locator('[data-sum-time]')).toHaveText(en['Alege']);
    expect(await page.title()).toBe(en['Cannoleria Titulescu · Pinsa romana în Sectorul 1, București']);

    // the choice follows the visitor to the other pages
    await page.getByRole('navigation', { name: en['Principală'] }).getByRole('link', { name: en['Meniu'], exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('#meniu .dish-desc').first()).toContainText(en['Sos de roșii și mozzarella']);
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });

  for (const lang of ['en', 'it']) {
    test(`leaves no Romanian behind in ${lang}`, async ({ page }) => {
      test.skip(test.info().project.name !== 'desktop', 'desktop only');
      expect(await visitEverything(page, lang)).toEqual([]);
    });
  }

  test('a language the site does not have is ignored, also when it is a word JavaScript knows', async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop', 'desktop only');
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const stays = async (path) => {
      await page.waitForTimeout(150);
      expect(new URL(page.url()).pathname, page.url()).toBe(path);
      expect(await page.evaluate(() => document.documentElement.lang), page.url()).toBe('ro');
    };
    for (const path of ['/contact', '/politica-de-cookies']) {
      for (const word of ['constructor', '__proto__', 'toString', 'xx']) { await page.goto(`${path}?lang=${word}`); await stays(path); }
      await page.evaluate(() => localStorage.setItem('lang', 'constructor'));
      await page.goto(path);
      await stays(path);
    }
    expect(errors).toEqual([]);
  });

  test('keeps the Italian titles Italian in every language', async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop', 'desktop only');
    await page.goto('/meniu?lang=en');
    await expect(page.locator('#meniu h1')).toHaveText('Il menù');
  });
});

test.describe('language switcher on a phone', () => {
  test.beforeEach(only('mobile'));
  test('stays clear of the menu button and the sign', async ({ page }) => {
    await page.goto('/');
    const btn = await switcher(page).boundingBox();
    const sign = await page.getByRole('banner').locator('.wordmark').boundingBox();
    expect(btn.x).toBeGreaterThanOrEqual(sign.x + sign.width);
    expect(btn.x + btn.width).toBeLessThanOrEqual(390);
  });

  for (const width of [390, 360]) {
    test(`leaves the sign whole and the menu button full size at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/');
      const banner = page.getByRole('banner');
      const sign = await banner.locator('.wordmark').evaluate((e) => ({ need: e.scrollWidth, has: e.clientWidth }));
      expect(sign.need, 'Titulescu spills out of the sign').toBeLessThanOrEqual(sign.has);
      await expect(banner.locator('.wordmark-place')).toBeVisible();
      const flag = await switcher(page).locator('svg.flag').boundingBox();
      expect(flag.x + flag.width, 'the flag keeps the page margin').toBeLessThanOrEqual(width - 16);
      for (const target of [banner.locator('.menu-toggle'), switcher(page)]) {
        const box = await target.boundingBox();
        expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
      }
    });
  }
});

// Every number, price, time and {placeholder} of the Romanian survives the translation, and nothing Romanian is left in it.
test.describe('translations keep the facts', () => {
  test.beforeEach(only('desktop'));
  for (const l of ['en', 'it']) {
    test(`${l}: same numbers and placeholders, no Romanian words, house punctuation`, () => {
      const facts = (s) => [...s.matchAll(/\d+|\{\w+\}/g)].map((m) => m[0]).sort().join(' ');
      const romanian = (s) => s.split(/[^\p{L}]+/u).filter((w) => /[ăâîșțĂÂÎȘȚ]/.test(w));
      const wrong = [];
      for (const [ro, out] of Object.entries(dict(l))) {
        if (facts(ro) !== facts(out)) wrong.push(`numbers: ${ro} -> ${out}`);
        const left = romanian(out).filter((w) => !romanian(ro).includes(w));
        if (left.length) wrong.push(`romanian ${left}: ${out}`);
        if (/[!—]/.test(out)) wrong.push(`punctuation: ${out}`);
      }
      expect(wrong).toEqual([]);
    });
  }
});
