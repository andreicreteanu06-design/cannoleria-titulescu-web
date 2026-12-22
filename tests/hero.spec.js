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

// The film is drawn from still frames; the canvas says which one it shows and how many have loaded.
// The film starts with the visitor's first move, so a small scroll comes first.
const allFrames = async (page) => { await page.evaluate(() => window.scrollBy(0, 2)); return page.waitForFunction(() => {
  const c = document.querySelector('#hero .hero-frames');
  return Number(c.dataset.loaded) === Number(c.dataset.count);
}, null, { timeout: 60_000 }); };
// Scrolls to a fraction of the pinned hero range and returns the film second on screen.
async function scrubTo(page, fraction) {
  await page.evaluate((f) => {
    const spacer = document.querySelector('#hero').parentElement;
    const range = spacer.offsetHeight - window.innerHeight;
    window.scrollTo(0, spacer.offsetTop + range * f);
  }, fraction);
  await page.waitForTimeout(1200);
  return page.evaluate(() => {
    const c = document.querySelector('#hero .hero-frames');
    return (Number(c.dataset.frame) / (Number(c.dataset.count) - 1)) * 10;
  });
}

test.describe('hero markup', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'desktop only'));
  test('ships the poster at once; the film frames come after the page', async ({ page, request }) => {
    const html = await (await request.get('/')).text();
    expect(html).toMatch(/<img class="hero-poster" src="assets\/img\/hero-poster-start\.webp"[^>]*fetchpriority="high"/);
    expect(html).toMatch(/<source media="\(max-aspect-ratio: 1\/1\)" srcset="assets\/img\/hero-frames\/m\/000\.webp">/); // a tall screen opens on the film's own first frame, not on a stretched slice of the wide one
    expect(html).not.toMatch(/<video/);
    await page.goto('/');
    await expect.poll(() => page.evaluate(() => performance.getEntriesByType('resource').filter((r) => /hero-frames/.test(r.name)).length)).toBeGreaterThan(0);
    // every frame request starts once the page has finished loading
    const { loaded, first } = await page.evaluate(() => ({
      loaded: performance.getEntriesByType('navigation')[0].loadEventStart,
      first: Math.min(...performance.getEntriesByType('resource').filter((r) => /hero-frames/.test(r.name)).map((r) => r.startTime)),
    }));
    expect(first).toBeGreaterThanOrEqual(loaded);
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
    await expect(page.getByRole('link', { name: 'Prenota un tavolo' }).first()).toHaveAttribute('href', './#rezervare');
    await expect(page.getByText(/scroll to discover/i)).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('scrubs the film forwards and backwards with the scroll', async ({ page }) => {
    await page.goto('/');
    await allFrames(page);
    const mid = await scrubTo(page, 0.5);
    expect(mid).toBeGreaterThan(4.3);
    expect(mid).toBeLessThan(6.5);
    const back = await scrubTo(page, 0.12);
    expect(back).toBeLessThan(mid - 2.5);
    expect(back).toBeGreaterThan(0.4);
  });

  test('keeps the stage caption and progress in step with the film', async ({ page }) => {
    await page.goto('/');
    await allFrames(page);
    for (const f of [0.05, 0.25, 0.5, 0.8]) {
      const t = await scrubTo(page, f);
      const current = page.locator('#hero [aria-current="step"]');
      await expect(current).toHaveCount(1);
      await expect(current).toContainText(stageAt(t));
    }
  });

  test('ends on the menu CTA, which leads to the menu', async ({ page }) => {
    await page.goto('/');
    await scrubTo(page, 0.99);
    const cta = page.getByRole('link', { name: 'Scopri il menù' });
    await expect(cta).toBeVisible();
    await expect(cta).toHaveAttribute('href', 'meniu');
    await cta.click();
    await expect(page).toHaveURL(/\/meniu$/);
    await expect(page.locator('#meniu h1')).toBeInViewport();
  });

  test('lets the visitor skip the animation from the first screen', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('navigation', { name: 'Principală' }).getByRole('link', { name: 'Meniu', exact: true }).click();
    await expect(page).toHaveURL(/\/meniu$/);
  });

  test('puts the skip link first in the tab order', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Tab');
    await expect(page.locator(':focus')).toHaveText('Sari la conținut');
  });
});

test.describe('mobile', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'mobile only'));

  test('scrubs the film with the scroll on a phone too, from tall frames', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('/');
    await allFrames(page);
    expect(await page.locator('#hero .hero-frames').getAttribute('data-count')).toBe('120');
    const mid = await scrubTo(page, 0.5);
    expect(mid).toBeGreaterThan(4.3);
    expect(mid).toBeLessThan(6.5);
    await expect(page.locator('#hero [aria-current="step"]')).toContainText(stageAt(mid));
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
    await expect(menu.getByRole('link', { name: 'Prenota un tavolo' })).toHaveAttribute('href', './#rezervare');
    await page.keyboard.press('Escape');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle).toBeFocused();
  });
});

test.describe('reduced motion', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'reduced-motion', 'reduced motion only'));

  test('shows a still hero with every line readable and nothing pinned', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 }); // tall, where the opening has a picture of its own
    await page.goto('/');
    expect(await page.locator('.hero-track').evaluate((t) => t.offsetHeight - t.firstElementChild.offsetHeight)).toBe(0);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Scopri il menù' })).toBeVisible();
    for (const s of STAGES) await expect(page.locator('#hero').getByText(s.name).first()).toBeVisible();
    await expect.poll(() => page.locator('#hero .hero-poster').evaluate((i) => i.currentSrc)).toMatch(/hero-poster-end\.webp$/);
    await expect(page.locator('#hero .hero-frames')).not.toHaveAttribute('data-frame', /./);
  });
});

test('the film waits for the first move, and the first scroll already holds it in place', async ({ page }, info) => {
  test.skip(info.project.name === 'reduced-motion', 'no film');
  await page.goto('/', { waitUntil: 'load' });
  await page.waitForTimeout(2500);
  const state = () => page.evaluate(() => ({ gsap: !!window.gsap, frames: new Set(performance.getEntriesByType('resource').filter((r) => /hero-frames/.test(r.name)).map((r) => r.name)).size, height: document.body.offsetHeight }));
  const before = await state();
  expect(before.gsap).toBe(false);
  expect(before.frames).toBeGreaterThan(5); // a few spread through the film are ready for that first scroll
  expect(before.frames).toBeLessThan(15);
  const top = await page.evaluate(async () => { window.scrollTo(0, 200); await new Promise(requestAnimationFrame); return document.getElementById('hero').getBoundingClientRect().top; });
  expect(top).toBe(0);
  await expect.poll(async () => (await state()).gsap).toBe(true);
  await page.waitForTimeout(800);
  expect((await state()).height).toBe(before.height);
});

test('offers a table between the address and the hours, until the closing buttons take over', async ({ page }, info) => {
  await page.goto('/');
  const meta = page.locator('#hero [data-hero-meta]');
  const book = meta.getByRole('link', { name: 'Rezervă o masă' });
  await expect(book).toBeVisible();
  await expect(book).toHaveAttribute('href', './#rezervare');
  const order = await meta.evaluate((m) => [...m.children].map((c) => c.querySelector('.address-link') ? 'address' : /Luni/.test(c.textContent) ? 'hours' : c.matches('a') ? 'book' : 'other'));
  expect(order.indexOf('book')).toBe(order.indexOf('address') + 1);
  expect(order.indexOf('hours')).toBe(order.indexOf('book') + 1);
  const [a, b, h] = await Promise.all(['.address-link', 'a.btn', 'p:nth-of-type(2)'].map((s) => meta.locator(s).first().boundingBox()));
  for (const box of [a, b, h]) expect(box.x + box.width).toBeLessThanOrEqual(info.project.use.viewport.width);
  if (info.project.name === 'reduced-motion') return; // the still hero keeps it on screen
  await scrubTo(page, 0.99);
  await expect(book).toBeHidden();
  await expect(page.getByRole('link', { name: 'Scopri il menù' })).toBeVisible();
});
