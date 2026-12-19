import { test, expect } from '@playwright/test';

// Stage windows in video seconds, from the client's hero video (dough, sauce and mozzarella, oven, finished pinsa).
const STAGES = [
  { name: 'La preparazione', from: 0 },
  { name: 'Gli ingredienti', from: 1.6 },
  { name: 'La tradizione', from: 4.2 },
  { name: 'Il risultato', from: 7.0 },
];
const stageAt = (t) => STAGES.filter((s) => t >= s.from).pop().name;


function collectErrors(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
}

// Scrolls to a fraction of the pinned hero range and waits until the video has finished seeking there.
async function scrubTo(page, fraction) {
  await page.evaluate((f) => {
    const spacer = document.querySelector('#hero').parentElement;
    const range = spacer.offsetHeight - window.innerHeight;
    window.scrollTo(0, spacer.offsetTop + range * f);
  }, fraction);
  await page.waitForTimeout(1200);
  await page.waitForFunction(() => !document.querySelector('#hero video').seeking);
  return page.evaluate(() => document.querySelector('#hero video').currentTime);
}

test.describe('hero markup', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'desktop only'));
  test('ships the poster at once and defers the video bytes', async ({ request }) => {
    const html = await (await request.get('/')).text();
    const video = html.match(/<video[^>]*>/)[0];
    expect(video).toContain('poster="assets/img/hero-poster-start.webp"');
    expect(video).toContain('preload="none"');
    expect(video).toMatch(/muted/);
    expect(video).toMatch(/playsinline/);
    expect(video).not.toMatch(/\ssrc=/);
  });
});

test.describe('desktop', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'desktop only'));

  test('shows the headline, the navigation and the table CTA', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/L'arte della pinsa/i);
    await expect(page.getByText("Un piccolo angolo d'Italia, nel cuore di Bucarest.")).toBeVisible();
    const nav = page.getByRole('navigation', { name: 'Principală' });
    for (const label of ['Acasă', 'Povestea', 'Meniu', 'Evenimente', 'Galerie', 'Contact']) {
      await expect(nav.getByRole('link', { name: label, exact: true })).toBeVisible();
    }
    await expect(page.getByRole('link', { name: 'Prenota un tavolo' }).first()).toHaveAttribute('href', '#rezervare');
    await expect(page.getByText(/scroll to discover/i)).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('scrubs the video forwards and backwards with the scroll', async ({ page }) => {
    await page.goto('/');
    await page.waitForFunction(() => document.querySelector('#hero video').readyState >= 1, null, { timeout: 30_000 });
    const mid = await scrubTo(page, 0.5);
    expect(mid).toBeGreaterThan(4.3);
    expect(mid).toBeLessThan(6.5);
    const back = await scrubTo(page, 0.12);
    expect(back).toBeLessThan(mid - 2.5);
    expect(back).toBeGreaterThan(0.4);
  });

  test('keeps the stage caption and progress in step with the video', async ({ page }) => {
    await page.goto('/');
    await page.waitForFunction(() => document.querySelector('#hero video').readyState >= 1, null, { timeout: 30_000 });
    for (const f of [0.05, 0.25, 0.5, 0.8]) {
      const t = await scrubTo(page, f);
      const current = page.locator('#hero [aria-current="step"]');
      await expect(current).toHaveCount(1);
      await expect(current).toContainText(stageAt(t));
    }
  });

  test('ends on the menu CTA, which leads to the menu', async ({ page }) => {
    await page.goto('/');
    await page.waitForFunction(() => document.querySelector('#hero video').readyState >= 1, null, { timeout: 30_000 });
    await scrubTo(page, 0.99);
    const cta = page.getByRole('link', { name: 'Scopri il menù' });
    await expect(cta).toBeVisible();
    await expect(cta).toHaveAttribute('href', '#meniu');
    await cta.click();
    await expect(page.locator('#meniu')).toBeInViewport();
  });

  test('lets the visitor skip the animation from the first screen', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('navigation', { name: 'Principală' }).getByRole('link', { name: 'Meniu', exact: true }).click();
    await expect(page.locator('#meniu')).toBeInViewport();
  });

  test('puts the skip link first in the tab order', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Tab');
    await expect(page.locator(':focus')).toHaveText('Sari la conținut');
  });
});

test.describe('mobile', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'mobile only'));

  test('plays the film in place without pinning the page', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('/');
    await expect(page.locator('.pin-spacer')).toHaveCount(0);
    const box = await page.locator('#hero').boundingBox();
    expect(box.height).toBeLessThanOrEqual(844 + 1);
    await page.waitForFunction(() => document.querySelector('#hero video').currentTime > 0.5, null, { timeout: 30_000 });
    const t = await page.evaluate(() => document.querySelector('#hero video').currentTime);
    await expect(page.locator('#hero [aria-current="step"]')).toContainText(stageAt(t));
    expect(errors).toEqual([]);
  });

  test('keeps the menu button left of the logo and opens the panel from that side', async ({ page }) => {
    await page.goto('/');
    const toggle = page.getByRole('button', { name: 'Meniu de navigare' });
    const t = await toggle.boundingBox();
    const logo = await page.getByRole('banner').locator('.wordmark-logo').boundingBox();
    expect(t.x + t.width).toBeLessThanOrEqual(logo.x);
    await toggle.click();
    const panel = page.locator('#site-menu');
    await expect.poll(async () => (await panel.boundingBox()).x).toBeLessThanOrEqual(1);
    const close = await panel.getByRole('button', { name: 'Închide meniul' }).boundingBox();
    expect(close.x).toBeLessThan(60);
  });

  test('opens and closes the side panel from the keyboard', async ({ page }) => {
    await page.goto('/');
    const toggle = page.getByRole('button', { name: 'Meniu de navigare' });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const menu = page.locator('#site-menu');
    await expect(menu.getByRole('link', { name: 'Povestea', exact: true })).toBeVisible();
    await expect(menu.getByRole('link', { name: 'Prenota un tavolo' })).toHaveAttribute('href', '#rezervare');
    await page.keyboard.press('Escape');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle).toBeFocused();
  });
});

test.describe('reduced motion', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'reduced-motion', 'reduced motion only'));

  test('shows a still hero with every line readable and nothing pinned', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.pin-spacer')).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Scopri il menù' })).toBeVisible();
    for (const s of STAGES) await expect(page.locator('#hero').getByText(s.name).first()).toBeVisible();
    await page.waitForTimeout(1500);
    expect(await page.evaluate(() => document.querySelector('#hero video').paused)).toBe(true);
  });
});
