import { test, expect } from '@playwright/test';

const lum = (rgb) => {
  const [r, g, b] = rgb.match(/\d+(\.\d+)?/g).slice(0, 3).map((v) => { const c = Number(v) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
// Keyboard focus on a control; returns its ring colour (WCAG 1.4.11 wants 3:1 against the ground it sits on).
async function ringOn(page, locator) {
  await page.keyboard.press('Tab');
  await locator.focus();
  expect(await locator.evaluate((el) => el.matches(':focus-visible'))).toBe(true);
  return locator.evaluate((el) => getComputedStyle(el).outlineColor);
}

// Fixes from the design audit of 2026-12-21.
test.describe('audit fixes', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'desktop only'));

  test('the glowing table button pulses on arrival, then rests (WCAG 2.2.2: no endless motion)', async ({ page }) => {
    await page.goto('/povestea');
    const counts = await page.locator('.nav-cta').evaluate((el) => [el, ...['::before', '::after'].map((p) => [el, p])].map((x) => Array.isArray(x) ? getComputedStyle(x[0], x[1]).animationIterationCount : getComputedStyle(x).animationIterationCount));
    for (const c of counts) expect(c).not.toBe('infinite');
    const total = await page.locator('.nav-cta').evaluate((el) => Math.max(...[getComputedStyle(el), getComputedStyle(el, '::before'), getComputedStyle(el, '::after')].map((s) => parseFloat(s.animationDuration) * Number(s.animationIterationCount))));
    expect(total).toBeLessThanOrEqual(5);
  });

  test('wrapping display lines keep at least 1.3 line height', async ({ page }) => {
    await page.goto('/');
    expect(await page.locator('.hero-sub').evaluate((el) => parseFloat(getComputedStyle(el).lineHeight) / parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(1.3);
    const q = page.locator('#intrebari summary').first();
    expect(await q.evaluate((el) => parseFloat(getComputedStyle(el).lineHeight) / parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(1.3);
  });

  test('a photo deck answers the pointer fast once it has been dealt', async ({ page }) => {
    await page.goto('/galerie');
    const deck = page.locator('.gallery-wall');
    await deck.scrollIntoViewIfNeeded();
    await expect(deck).toHaveClass(/is-dealt/);
    expect(await deck.locator('li').first().evaluate((el) => parseFloat(getComputedStyle(el).transitionDuration))).toBeLessThanOrEqual(0.3);
  });

  test('the nav over the film keeps text contrast: the top of the scrim is dark enough', async ({ page }) => {
    await page.goto('/');
    const top = await page.locator('.hero-scrim').evaluate((el) => getComputedStyle(el).backgroundImage.match(/rgba\(36, 33, 31, ([\d.]+)\)/)[1]);
    expect(Number(top)).toBeGreaterThanOrEqual(0.72);
  });

  test('a filled button keeps a 3:1 focus ring on the olive footer', async ({ page }) => {
    await page.goto('/contact');
    const olive = 'rgb(40, 61, 48)';
    expect(ratio(await ringOn(page, page.locator('#contact .footer-col .btn-primary')), olive)).toBeGreaterThanOrEqual(3);
    expect(ratio(await ringOn(page, page.locator('#contact .footer-col .btn-whatsapp').first()), olive)).toBeGreaterThanOrEqual(3);
  });

  test('on a light ground the ring stays dark', async ({ page }) => {
    await page.goto('/evenimente');
    const ring = await ringOn(page, page.locator('.tavolata-cta'));
    expect(ratio(ring, 'rgb(244, 235, 221)')).toBeGreaterThanOrEqual(3);
  });
});

// The config stores a decision so the banner stays away; these two need it up.
test.describe('with the cookie banner up', () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'desktop only'));

  test('the banner is in the page itself, up before the scripts run (it was the late LCP)', async ({ page }) => {
    await page.route('**/js/main.js', (r) => r.abort());
    await page.goto('/galerie');
    await expect(page.locator('[data-consent-banner]')).toBeVisible();
    await expect(page.locator('[data-consent-banner]')).toContainText('Politica de cookies');
  });

  test('its cream buttons keep a 3:1 focus ring on the dark banner', async ({ page }) => {
    await page.goto('/galerie');
    expect(ratio(await ringOn(page, page.locator('.consent-btn-equal').first()), 'rgb(36, 33, 31)')).toBeGreaterThanOrEqual(3);
  });

  test('a control the keyboard reaches is never left under the cookie banner', async ({ page }) => {
    await page.goto('/galerie');
    const banner = page.locator('.consent-banner');
    await expect(banner).toBeVisible();
    await page.keyboard.press('Tab');
    const link = page.locator('.site-footer a').last();
    const top = (await banner.boundingBox()).y;
    // focus scrolls smoothly here, so wait for it to settle; a page still starting up can cut the scroll short, so focus again
    await expect(async () => {
      await link.blur();
      await link.focus();
      await expect.poll(async () => { const l = await link.boundingBox(); return l.y + l.height; }, { timeout: 3000 }).toBeLessThanOrEqual(top);
    }).toPass({ timeout: 15_000 });
  });
});

// Without the film there is nothing to show through the header, so it is solid in the markup itself,
// not after main.js has loaded the language (until then cream links sat on a cream section).
test.describe('header before any script', () => {
  test.use({ javaScriptEnabled: false });
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'desktop only'));
  for (const path of ['/povestea', '/meniu', '/evenimente', '/galerie', '/contact']) {
    test(`${path} starts under a solid header`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator('[data-header]')).toHaveClass(/is-solid/);
    });
  }
  test('the home page keeps the header clear over the film', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-header]')).not.toHaveClass(/is-solid/);
  });
});

// Fixes from the Lighthouse run of 2026-12-21.
test.describe('lighthouse fixes', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'desktop only'));

  test('the built page carries its styles and loads its scripts in one or two files', async ({ page }) => {
    test.skip(process.env.SITE_DIR !== 'dist', 'the build does this');
    await page.goto('/');
    await expect(page.locator('link[rel="stylesheet"]')).toHaveCount(0);
    const preloaded = await page.locator('link[rel="modulepreload"]').evaluateAll((ls) => ls.map((l) => new URL(l.href).pathname));
    await page.waitForLoadState('load');
    const loaded = await page.evaluate(() => performance.getEntriesByType('resource').map((e) => new URL(e.name).pathname).filter((p) => /^\/js\/.+\.js$/.test(p) && p !== '/js/main.js'));
    expect(loaded.length).toBeLessThanOrEqual(1);
    for (const p of loaded) expect(preloaded).toContain(p);
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(36, 33, 31)'); // the styles apply
  });

  test('the shopfront photo, the first thing Povestea shows, is not lazy', async ({ page }) => {
    await page.goto('/povestea');
    const img = page.locator('.story-collage img').first();
    await expect(img).toHaveAttribute('src', /fatada/);
    await expect(img).not.toHaveAttribute('loading', 'lazy');
    await expect(img).toHaveAttribute('fetchpriority', 'high');
  });

  test('every party-size button is named by what it shows (WCAG 2.5.3)', async ({ page }) => {
    await page.goto('/#rezervare');
    const chips = page.locator('.people-chip');
    await expect(chips.first()).toBeVisible();
    for (const c of await chips.all()) {
      const [shown, name] = await c.evaluate((el) => [el.textContent.trim(), el.getAttribute('aria-label') ?? el.textContent.trim()]);
      expect(name).toContain(shown);
    }
  });

  test('the favourites carousel puts its slides in no list', async ({ page }) => {
    await page.goto('/');
    await page.locator('#preferate').scrollIntoViewIfNeeded();
    await expect(page.locator('[data-fav]').first()).toBeAttached();
    expect(await page.locator('[data-fav]').evaluateAll((els) => els.filter((e) => e.tagName === 'LI' || e.closest('ul, ol, [role="list"]')).length)).toBe(0);
  });

  test('the Povestea statement is readable before the scroll lights it (3:1, large text)', async ({ page }) => {
    await page.goto('/povestea');
    const words = page.locator('[data-highlight] .wi');
    await expect.poll(() => words.first().evaluate((w) => w.style.opacity)).not.toBe('');
    const worst = await words.evaluateAll((ws) => {
      const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      const ground = [244, 235, 221];
      return Math.min(...ws.map((w) => {
        const a = Number(getComputedStyle(w).opacity);
        const ink = getComputedStyle(w).color.match(/\d+/g).slice(0, 3).map(Number);
        const mix = ink.map((v, i) => ground[i] + a * (v - ground[i]));
        return (lum(ground) + 0.05) / (lum(mix) + 0.05);
      }));
    });
    expect(worst).toBeGreaterThanOrEqual(3);
  });

  test('the menu book takes its place without moving the page (CLS)', async ({ page }) => {
    await page.goto('/meniu');
    await expect(page.locator('#meniu .book')).toBeAttached();
    await page.waitForTimeout(800);
    const cls = await page.evaluate(() => new Promise((done) => {
      let sum = 0;
      new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) sum += e.value; }).observe({ type: 'layout-shift', buffered: true });
      setTimeout(() => done(sum), 300);
    }));
    expect(cls).toBeLessThan(0.05);
  });
});

test.describe('a returning visitor', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'desktop only'));
  test('never sees the banner, not even before the scripts run', async ({ page }) => {
    await page.route('**/js/main.js', (r) => r.abort());
    await page.goto('/galerie');
    await expect(page.locator('[data-consent-banner]')).toBeAttached();
    await expect(page.locator('[data-consent-banner]')).toBeHidden();
  });
});
