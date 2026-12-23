import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const menu = JSON.parse(readFileSync('data/menu.json', 'utf8'));
const MENU_NAMES = new Set(menu.chapters.flatMap((c) => c.sections.flatMap((s) => s.items.map((i) => i.name))));
const WA = /^https:\/\/wa\.me\/40773957224\?text=/;
const only = (name) => ({}, info) => test.skip(info.project.name !== name, `${name} only`);

function collectErrors(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
}

test.describe('page on desktop', () => {
  test.beforeEach(only('desktop'));

  test('signs the header with the Cannoleria logo, not plain text', async ({ page }) => {
    await page.goto('/');
    const home = page.getByRole('banner').getByRole('link', { name: 'Cannoleria Titulescu, pagina principală' });
    const logo = home.locator('img');
    await expect(logo).toHaveAttribute('src', /assets\/branding\/cannoleria-logo-\d+\.webp$/);
    const img = await logo.evaluate((i) => {
      const cs = getComputedStyle(i);
      return { ok: i.complete && i.naturalWidth > 0, nw: i.naturalWidth, nh: i.naturalHeight, fit: cs.objectFit, filter: cs.filter };
    });
    expect(img.ok).toBe(true);
    expect(img.fit).toBe('contain');
    expect(img.filter).toBe('none'); // the original mark in its own colours, no CSS recolouring
    // the original has black ink, so it sits on a light ground, never straight on the dark header
    const ground = await home.evaluate((a) => getComputedStyle(a).backgroundColor.match(/\d+/g).slice(0, 3).map(Number));
    expect(Math.min(...ground)).toBeGreaterThan(200);
    const box = await logo.boundingBox();
    expect(Math.abs(box.width / box.height - img.nw / img.nh)).toBeLessThan(0.05); // original proportions
    expect(box.height).toBeGreaterThanOrEqual(48);
    const widest = Math.max(...(await logo.getAttribute('srcset')).match(/\d+(?=w)/g).map(Number));
    expect(widest).toBeGreaterThanOrEqual(box.width * 3); // a file sharp enough for 3x screens
    await expect(home).toContainText('Titulescu');
  });

  test('tells Google what the page shows: one Restaurant, with no ratings of its own making', async ({ page }) => {
    await page.goto('/');
    const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
    expect(blocks).toHaveLength(1);
    const data = JSON.parse(blocks[0]);
    const r = data['@graph']?.find((n) => n['@type'] === 'Restaurant') ?? data; // the build adds the page around it
    expect(r['@type']).toBe('Restaurant');
    expect(r.name).toBe('Cannoleria Titulescu');
    // every fact must be the one printed on the page, not a second copy that can drift
    await expect(page.locator('footer')).toContainText(r.address.streetAddress.replace('Șoseaua', 'Șos.'));
    await expect(page.locator(`a[href="tel:${r.telephone}"]`).first()).toBeAttached();
    const faq = await page.locator('#intrebari').textContent(); // the answers sit in closed <details>
    for (const h of r.openingHoursSpecification) expect(faq).toContain(`${h.opens} și ${h.closes}`);
    expect(r.openingHoursSpecification.flatMap((h) => h.dayOfWeek).sort()).toEqual(
      ['Friday', 'Monday', 'Saturday', 'Sunday', 'Thursday', 'Tuesday', 'Wednesday']);
    const SITE = 'https://cannoleriatitulescu.ro/';
    expect(r.url).toBe(SITE);
    const menuUrl = typeof r.hasMenu === 'string' ? r.hasMenu : r.hasMenu.url; // the built page spells the whole menu out
    expect(menuUrl).toBe(`${SITE}meniu`);
    expect(r.image).toMatch(new RegExp(`^${SITE}assets/`));
    // the brief: no review or rating markup that we did not earn on a real platform
    expect(blocks[0]).not.toMatch(/aggregateRating|"review"|ratingValue/);
    await page.goto('/contact');
    await expect(page.locator(`a[href="mailto:${r.email}"]`)).toBeAttached();
  });

  test('tells Google which address serves which language', async ({ page }) => {
    const SITE = 'https://cannoleriatitulescu.ro/';
    const want = { ro: SITE, en: `${SITE}en/`, it: `${SITE}it/`, 'x-default': SITE };
    const paths = process.env.SITE_DIR === 'dist' ? [['/', SITE], ['/en/', `${SITE}en/`], ['/it/', `${SITE}it/`]] // the built pages
      : [['/', SITE], ['/?lang=en&utm_source=x', `${SITE}en/`], ['/?lang=it', `${SITE}it/`], ['/?lang=ro', SITE]]; // the working copy translates in place
    for (const [path, canonical] of paths) {
      await page.goto(path);
      const alts = await page.locator('link[rel="alternate"][hreflang]').evaluateAll((ls) => Object.fromEntries(ls.map((l) => [l.hreflang, l.href])));
      expect(alts).toEqual(want);
      // one canonical per language, so the English and Italian pages are not taken for copies of the Romanian one
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', canonical);
    }
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', new RegExp(`^${SITE}assets/`));
  });

  test('loads every page without errors or sideways scroll', async ({ page }) => {
    const errors = collectErrors(page);
    for (const path of ['/', '/povestea', '/meniu', '/evenimente', '/galerie', '/contact']) {
      await page.goto(path);
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForTimeout(600);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(1440);
    }
    expect(errors).toEqual([]);
  });

  test('tells the story with the restaurant\'s own facts and film', async ({ page }) => {
    await page.goto('/povestea');
    const story = page.locator('#povestea');
    await expect(story).toContainText('2023');
    await expect(story).toContainText('2024');
    await expect(story).toContainText('100% italiene');
    await expect(story).toContainText('Chef Andrea Di Russo');
    const imgs = story.locator('img');
    expect(await imgs.count()).toBeGreaterThanOrEqual(3);
    for (const alt of await imgs.evaluateAll((els) => els.map((e) => e.alt))) expect(alt.length).toBeGreaterThan(10);
  });

  test('puts the green open button on the cover, under the logo and the title', async ({ page }) => {
    await page.goto('/meniu');
    await page.locator('#meniu').scrollIntoViewIfNeeded();
    const cover = page.locator('#meniu [data-page="cover"]');
    const btn = cover.getByRole('button', { name: 'Deschide meniul' });
    await expect(btn).toBeVisible();
    const [logo, title, b] = await Promise.all([cover.locator('img').boundingBox(), cover.getByText('Titulescu').boundingBox(), btn.boundingBox()]);
    expect(b.y).toBeGreaterThan(title.y + title.height);
    expect(title.y).toBeGreaterThan(logo.y);
    expect(await btn.evaluate((el) => getComputedStyle(el, '::after').backgroundColor)).toBe('rgb(40, 61, 48)');
    await expect(page.locator('#meniu .menu-aside [data-book-open]')).toHaveCount(0);
    await btn.click();
    await expect(page.locator('#meniu [data-book-status]')).toHaveText(/Paginile 1–2/);
  });

  test('lights up the two main calls to action', async ({ page }) => {
    await page.goto('/meniu');
    await page.locator('#meniu').scrollIntoViewIfNeeded();
    for (const el of [page.locator('.nav-cta'), page.locator('#meniu [data-page="cover"] [data-book-open]')]) {
      await expect(el).toHaveClass(/btn-glow/);
      expect(await el.evaluate((e) => getComputedStyle(e, '::before').animationName)).not.toBe('none');
    }
  });

  test('the home page shows the mini cannoli trays, small, with a WhatsApp order button', async ({ page }) => {
    await page.goto('/');
    const s = page.locator('#cannoli');
    await s.scrollIntoViewIfNeeded();
    await expect(s.locator('.tray')).toHaveCount(2);
    await expect(s).not.toContainText('lei'); // the owner wants no prices here; the menu keeps them
    // the brand's own mini cannoli photos (a tray and a box), never the big cannoli passed off as small ones
    const imgs = s.locator('.gallery-deck img');
    expect(await imgs.evaluateAll((els) => els.map((e) => e.getAttribute('src').split('/').pop()))).toEqual(['mini-cannoli-tava.webp', 'mini-cannoli-cutie.webp']);
    for (const img of await imgs.all()) await expect.poll(() => img.evaluate((i) => i.complete && i.naturalWidth > 0)).toBe(true);
    await expect(s.locator('img[alt*="12"], img[alt*="20"]')).toHaveCount(0); // the box in the photo holds eight: no count in the words
    await expect(s.getByRole('link', { name: 'Comandă mini cannoli pe WhatsApp' })).toBeVisible();
    expect(await s.getByRole('link', { name: /mini cannoli/i }).getAttribute('href')).toMatch(WA);
    expect((await s.boundingBox()).height, 'a small block').toBeLessThan(720);
    const order = await page.locator('main > section').evaluateAll((ss) => ss.map((x) => x.id));
    expect(order.indexOf('cannoli')).toBe(order.indexOf('galerie') + 1);
  });

  test('the events page leaves the trays to the home page', async ({ page }) => {
    await page.goto('/evenimente');
    await expect(page.locator('[data-trays]')).toHaveCount(0);
  });

  test('answers the common questions from what we know', async ({ page }) => {
    await page.goto('/');
    const items = page.locator('#intrebari details');
    expect(await items.count()).toBeGreaterThanOrEqual(5);
    const first = items.first();
    await first.locator('summary').click();
    await expect(first).toHaveAttribute('open', '');
    await expect(page.locator('#intrebari')).toContainText('0773 957 224');
  });

  test('shows the map at once and every route leads to Google Maps directions', async ({ page }) => {
    const google = [];
    page.on('request', (r) => { if (/google\./.test(r.url())) google.push(r.url()); });
    await page.goto('/contact');
    const contact = page.locator('#contact');
    await contact.scrollIntoViewIfNeeded();
    // a map image served by the site: nothing goes to Google until the visitor taps
    const map = contact.locator('a.map-frame img');
    await expect(map).toBeVisible();
    await expect(map).toHaveAttribute('alt', /Titulescu 92/);
    expect(await map.evaluate((i) => i.complete && i.naturalWidth > 0)).toBe(true);
    await expect(contact.locator('iframe')).toHaveCount(0);
    await expect(contact).toContainText('© OpenStreetMap');
    const directions = /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=/;
    await expect(contact.locator('a.map-frame')).toHaveAttribute('href', directions);
    await expect(contact.getByRole('link', { name: 'Indicații în Google Maps' })).toHaveAttribute('href', directions);
    expect(google).toEqual([]);
    await expect(page.locator('#contact').getByRole('link', { name: /recenzii/i })).toHaveAttribute('href', /google\.com\/maps/);
    const html = await page.content();
    expect(html).not.toMatch(/aggregateRating|★|\d[.,]\d\s*\/\s*5/);
  });

  test('the contact page leads straight to the reservation calendar', async ({ page }) => {
    await page.goto('/contact');
    const cta = page.locator('#contact').getByRole('link', { name: 'Rezervă o masă' });
    await expect(cta).toHaveAttribute('href', './#rezervare');
    await cta.click();
    await expect(page.locator('#rezervare [data-people]').first()).toBeInViewport();
  });

  test('every WhatsApp link on the site is a green button with the WhatsApp mark', async ({ page }) => {
    const GREEN = 'rgb(37, 211, 102)'; // #25D366
    let seen = 0;
    for (const path of ['/', '/povestea', '/meniu', '/evenimente', '/galerie', '/contact']) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      for (const a of await page.locator('a[href*="wa.me"]').all()) {
        if (!(await a.isVisible())) continue;
        seen++;
        expect(await a.evaluate((e) => getComputedStyle(e).backgroundColor), `${path} ${await a.textContent()}`).toBe(GREEN);
        await expect(a.locator('svg')).toHaveCount(1);
      }
    }
    expect(seen).toBeGreaterThanOrEqual(3);
    // and the assistant's answers
    await page.getByRole('button', { name: 'Asistentul Cannoleria' }).click();
    await page.locator('[data-assist]').getByRole('button', { name: 'Cum rezerv o masă?' }).click();
    const wa = page.locator('[data-assist] .assist-a a[href*="wa.me"]').last();
    expect(await wa.evaluate((e) => getComputedStyle(e).backgroundColor)).toBe(GREEN);
    await expect(wa.locator('svg')).toHaveCount(1);
  });

  test('the footer ends with the alcohol notice and the social pages', async ({ page }) => {
    await page.goto('/');
    const footer = page.locator('footer');
    const social = { Facebook: 'https://www.facebook.com/cannoleria.ro', Instagram: 'https://www.instagram.com/cannoleria.titulescu/', TikTok: 'https://www.tiktok.com/@cannoleria.titulescu' };
    for (const [name, href] of Object.entries(social)) {
      const a = footer.getByRole('link', { name });
      await expect(a).toHaveAttribute('href', href);
      await expect(a).toHaveAttribute('rel', /noopener/);
      await expect(a.locator('svg')).toHaveCount(1);
      await expect(a).toHaveText(''); // the emblem only
      const box = await a.boundingBox();
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
    const notice = footer.locator('.footer-age');
    await expect(notice).toContainText('Vânzarea băuturilor alcoolice către minori este strict interzisă.');
    await expect(notice.getByRole('img', { name: 'Interzis sub 18 ani' })).toBeVisible();
    const size = await notice.evaluate((p) => parseFloat(getComputedStyle(p).fontSize));
    expect(size).toBeGreaterThanOrEqual(12);
    expect(size).toBeLessThanOrEqual(14);
    // centred under everything else, the last thing on the page
    const box = await notice.boundingBox();
    expect(Math.abs(box.x + box.width / 2 - 720)).toBeLessThan(4);
    expect(await notice.evaluate((p) => !p.parentElement.nextElementSibling && !p.nextElementSibling)).toBe(true);
  });

  test('the address opens the place in Google Maps wherever it is written', async ({ page }) => {
    await page.goto('/');
    const place = /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=Cannoleria%20Titulescu/;
    for (const where of ['#hero', 'footer .footer-visit', '.site-menu-foot']) {
      const a = page.locator(where).locator('a', { hasText: 'Titulescu 92' }).first();
      await expect(a).toHaveAttribute('href', place);
      await expect(a).toHaveAttribute('target', '_blank');
    }
  });

  test('every phone number on the page opens a call', async ({ page }) => {
    await page.goto('/');
    const numbers = page.locator('a', { hasText: '0773 957 224' });
    expect(await numbers.count()).toBeGreaterThan(1);
    for (const a of await numbers.all()) await expect(a).toHaveAttribute('href', 'tel:+40773957224');
  });
});

test.describe('page on a phone', () => {
  test.beforeEach(only('mobile'));

  test('opens the side panel from the three lines and closes it every way', async ({ page }) => {
    await page.goto('/');
    const toggle = page.getByRole('button', { name: 'Meniu de navigare' });
    await expect(toggle.locator('.menu-toggle-bar')).toHaveCount(3);
    await toggle.click();
    const panel = page.locator('#site-menu');
    await expect(panel.getByRole('link', { name: 'Galerie', exact: true })).toBeVisible();
    await page.waitForTimeout(600);
    const box = await panel.boundingBox();
    expect(box.width).toBeLessThan(390);
    expect(box.x).toBeCloseTo(0, 0); // it opens from the left, under the menu button
    expect(box.height).toBeGreaterThan(800);
    await expect(panel.locator('.btn-glow')).toBeVisible();

    await page.mouse.click(378, 420); // the dimmed page beside the panel
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');

    await toggle.click();
    await panel.getByRole('link', { name: 'Galerie', exact: true }).click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#galerie')).toBeInViewport();
  });

  test('keeps a reserve and call bar in reach after the film', async ({ page }) => {
    await page.goto('/');
    const bar = page.locator('[data-action-bar]');
    await expect(bar).toBeHidden();
    await page.evaluate(() => document.querySelector('#preferate').scrollIntoView());
    await expect(bar).toBeVisible();
    await expect(bar.getByRole('link', { name: /Rezervă/ })).toHaveAttribute('href', './#rezervare');
    await expect(bar.getByRole('link', { name: /Sună/ })).toHaveAttribute('href', 'tel:+40773957224');
    for (const b of await bar.getByRole('link').all()) expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(44);
  });

  test('fits the phone and keeps form text at 16px', async ({ page }) => {
    await page.goto('/');
    await page.locator('#rezervare').scrollIntoViewIfNeeded();
    await expect(page.locator('.cal-day').first()).toBeAttached();
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(800);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    for (const size of await page.locator('#rezervare input, #rezervare select, #rezervare textarea').evaluateAll((els) => els.map((e) => parseFloat(getComputedStyle(e).fontSize)))) {
      expect(size).toBeGreaterThanOrEqual(16);
    }
  });
});

test.describe('page under reduced motion', () => {
  test.beforeEach(only('reduced-motion'));

  test('shows every heading and picture at rest, with no glow pulse', async ({ page }) => {
    for (const [path, id] of [['/', 'preferate'], ['/', 'rezervare'], ['/', 'intrebari'], ['/povestea', 'povestea'], ['/meniu', 'gusto'], ['/evenimente', 'evenimente'], ['/galerie', 'galerie']]) {
      await page.goto(path);
      await page.evaluate((i) => document.getElementById(i).scrollIntoView(), id);
      const h = page.locator(`#${id} :is(h1, h2)`).first();
      await expect(h).toBeVisible();
      expect(await h.evaluate((e) => [...e.querySelectorAll('*')].concat(e).every((x) => getComputedStyle(x).opacity === '1' && !/matrix|translate/.test(getComputedStyle(x).transform.replace('none', ''))))).toBe(true);
    }
    await page.goto('/povestea');
    for (const o of await page.locator('#povestea img').evaluateAll((els) => els.map((e) => getComputedStyle(e.parentElement).clipPath))) {
      expect(o === 'none' || /inset\(0/.test(o)).toBe(true);
    }
    expect(await page.locator('.nav-cta').evaluate((e) => getComputedStyle(e, '::before').animationName)).toBe('none');
  });
});
