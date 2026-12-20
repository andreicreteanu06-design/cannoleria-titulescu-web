import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const menu = JSON.parse(readFileSync('data/menu.json', 'utf8'));
const taste = JSON.parse(readFileSync('data/taste.json', 'utf8'));
const MENU_NAMES = new Set(menu.chapters.flatMap((c) => c.sections.flatMap((s) => s.items.map((i) => i.name))));
const WA = /^https:\/\/wa\.me\/40773957224\?text=/;
const only = (name) => ({}, info) => test.skip(info.project.name !== name, `${name} only`);

function collectErrors(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
}
// Every link we open in a new tab is captured instead of leaving the test page.
async function stubOpen(page) {
  await page.addInitScript(() => { window.__opened = []; window.open = (u) => { window.__opened.push(String(u)); return null; }; });
}
const opened = (page) => page.evaluate(() => window.__opened);
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const CLOSED_DAYS = readFileSync('js/config.js', 'utf8').match(/CLOSED_DAYS = (\[[^\]]*\])/)[1].match(/\d{4}-\d{2}-\d{2}/g);
function nextDay(weekday) { // 0 Sunday .. 6 Saturday, always in the future, never a closed day
  const d = new Date();
  d.setDate(d.getDate() + 1);
  while (d.getDay() !== weekday || CLOSED_DAYS.includes(ymd(d))) d.setDate(d.getDate() + 1);
  return ymd(d);
}

test.describe('data', () => {
  test.beforeEach(only('desktop'));
  test('every recommendation is a dish from the printed menu', () => {
    for (const names of Object.values(taste.picks)) {
      expect(names).toHaveLength(3);
      for (const n of names) expect(MENU_NAMES.has(n), n).toBe(true);
    }
  });
});

test.describe('page on desktop', () => {
  test.beforeEach(only('desktop'));

  test('signs the header with the Cannoleria logo, not plain text', async ({ page }) => {
    await page.goto('/');
    const home = page.getByRole('banner').getByRole('link', { name: 'Cannoleria Titulescu, începutul paginii' });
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
    const r = JSON.parse(blocks[0]);
    expect(r['@type']).toBe('Restaurant');
    expect(r.name).toBe('Cannoleria Titulescu');
    // every fact must be the one printed on the page, not a second copy that can drift
    await expect(page.locator('footer')).toContainText(r.address.streetAddress.replace('Șoseaua', 'Șos.'));
    await expect(page.locator(`a[href="tel:${r.telephone}"]`).first()).toBeAttached();
    await expect(page.locator(`a[href="mailto:${r.email}"]`)).toBeAttached();
    const faq = await page.locator('#intrebari').textContent(); // the answers sit in closed <details>
    for (const h of r.openingHoursSpecification) expect(faq).toContain(`${h.opens} și ${h.closes}`);
    expect(r.openingHoursSpecification.flatMap((h) => h.dayOfWeek).sort()).toEqual(
      ['Friday', 'Monday', 'Saturday', 'Sunday', 'Thursday', 'Tuesday', 'Wednesday']);
    const SITE = 'https://cannoleriatitulescu.ro/';
    expect(r.url).toBe(SITE);
    expect(r.hasMenu).toBe(`${SITE}#meniu`);
    await expect(page.locator(new URL(r.hasMenu).hash)).toBeAttached();
    expect(r.image).toMatch(new RegExp(`^${SITE}assets/`));
    // the brief: no review or rating markup that we did not earn on a real platform
    expect(blocks[0]).not.toMatch(/aggregateRating|"review"|ratingValue|priceRange/);
  });

  test('tells Google which address serves which language', async ({ page }) => {
    const SITE = 'https://cannoleriatitulescu.ro/';
    const want = { ro: SITE, en: `${SITE}?lang=en`, it: `${SITE}?lang=it`, 'x-default': SITE };
    for (const [path, canonical] of [['/', SITE], ['/?lang=en&utm_source=x', `${SITE}?lang=en`], ['/?lang=it', `${SITE}?lang=it`], ['/?lang=ro', SITE]]) {
      await page.goto(path);
      const alts = await page.locator('link[rel="alternate"][hreflang]').evaluateAll((ls) => Object.fromEntries(ls.map((l) => [l.hreflang, l.href])));
      expect(alts).toEqual(want);
      // one canonical per language, so the English and Italian pages are not taken for copies of the Romanian one
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', canonical);
    }
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', new RegExp(`^${SITE}assets/`));
  });

  test('loads every section without errors or sideways scroll', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('/');
    for (const id of ['povestea', 'meniu', 'gusto', 'evenimente', 'galerie', 'rezervare', 'intrebari', 'contact']) {
      await expect(page.locator(`#${id}`).getByRole('heading', { level: 2 }).first()).toBeAttached();
    }
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(800);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1440);
    expect(errors).toEqual([]);
  });

  test('tells the story with the restaurant\'s own facts and film', async ({ page }) => {
    await page.goto('/');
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
    await page.goto('/');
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
    await page.goto('/');
    for (const el of [page.locator('.nav-cta'), page.locator('#meniu [data-page="cover"] [data-book-open]')]) {
      await expect(el).toHaveClass(/btn-glow/);
      expect(await el.evaluate((e) => getComputedStyle(e, '::before').animationName)).not.toBe('none');
    }
  });

  test('marks the section in view in the navigation', async ({ page }) => {
    await page.goto('/');
    await page.locator('#galerie').scrollIntoViewIfNeeded();
    await page.evaluate(() => document.querySelector('#galerie').scrollIntoView());
    await expect(page.getByRole('navigation', { name: 'Principală' }).getByRole('link', { name: 'Galerie', exact: true }))
      .toHaveAttribute('aria-current', 'true');
    // the planner has no nav link, so nothing stays marked while it is on screen
    await page.evaluate(() => document.querySelector('#rezervare').scrollIntoView());
    await expect(page.locator('.nav-link[aria-current]')).toHaveCount(0);
  });

  test('recommends three dishes from the menu and turns them into a table request', async ({ page }) => {
    await page.goto('/');
    const box = page.locator('#gusto');
    await box.getByText('Seara', { exact: true }).click();
    await box.getByText('Ceva dulce', { exact: true }).click();
    await box.getByText('În doi', { exact: true }).click();
    const cards = box.locator('[data-pick]');
    await expect(cards).toHaveCount(3);
    await expect(cards.first()).toContainText(taste.picks['seara-dulce'][0]);
    for (const t of await cards.allTextContents()) expect(t).toMatch(/\d+ lei/);
    const href = await box.getByRole('link', { name: /Rezervă/ }).getAttribute('href');
    expect(href).toMatch(WA);
    const text = decodeURIComponent(href.split('text=')[1]);
    expect(text).toContain('seara');
    expect(text).toContain('două persoane');
    expect(text).toContain(taste.picks['seara-dulce'][0]);
    await box.getByText('La prânz', { exact: true }).click();
    await expect(cards.first()).toContainText(taste.picks['pranz-dulce'][0]);
  });

  test('opens the book at the recommended dish', async ({ page }) => {
    await page.goto('/');
    const box = page.locator('#gusto');
    await box.getByText('La o cafea', { exact: true }).click();
    await box.getByText('Ceva dulce', { exact: true }).click();
    await box.getByRole('button', { name: 'Vezi în meniu' }).click();
    await expect(page.locator('#meniu [data-page]:not([inert])').getByRole('heading', { name: 'Dolci & gelato' })).toBeVisible();
  });

  test('offers a table for groups with the mini cannoli trays from the menu', async ({ page }) => {
    await page.goto('/');
    const s = page.locator('#evenimente');
    await expect(s).toContainText('100 lei');
    await expect(s).toContainText('140 lei');
    const href = await s.getByRole('link', { name: /grup/i }).getAttribute('href');
    expect(href).toMatch(WA);
  });

  test('shows eight stills from the film, with no captions', async ({ page }) => {
    await page.goto('/');
    const imgs = page.locator('#galerie img');
    await expect(imgs).toHaveCount(8);
    for (const alt of await imgs.evaluateAll((els) => els.map((e) => e.alt))) expect(alt.length).toBeGreaterThan(10);
    await expect(page.locator('#galerie figcaption')).toHaveCount(0);
  });

  test('books through the Cannoleria planner and hands the request to WhatsApp', async ({ page }) => {
    await stubOpen(page);
    await page.goto('/');
    const s = page.locator('#rezervare');
    const pickDay = async (date) => {
      for (const dir of ['Luna următoare', 'Luna anterioară']) { // the date may sit in a later or an earlier month than the one shown
        for (let i = 0; i < 3 && !(await s.locator(`[data-date="${date}"]`).count()); i++) {
          const nav = s.getByRole('button', { name: dir });
          if (await nav.isDisabled()) break;
          await nav.click();
        }
      }
      await s.locator(`[data-date="${date}"]`).click();
    };
    const today = new Date();
    if (today.getDate() > 1) {
      const y = new Date(today); y.setDate(today.getDate() - 1);
      await expect(s.locator(`[data-date="${ymd(y)}"]`)).toBeDisabled();
    }

    await s.getByRole('button', { name: '4 persoane' }).click();
    await pickDay(nextDay(6));
    await expect(s.locator('[data-slot]').first()).toHaveText('12:30');
    await pickDay(nextDay(1));
    await expect(s.locator('[data-slot]').first()).toHaveText('10:30');
    await s.locator('[data-slot="19:30"]').click();
    await s.getByRole('button', { name: 'Continuă' }).click();

    const send = s.getByRole('button', { name: 'Trimite cererea pe WhatsApp' });
    await send.click();
    await expect(s.getByLabel('Nume')).toHaveAttribute('aria-invalid', 'true');
    expect(await opened(page)).toEqual([]);

    await s.getByLabel('Nume').fill('Ioana Popescu');
    // one-tap answers, so nobody has to type: one occasion, any of the notes, tapped twice to undo
    const occasion = s.getByRole('group', { name: 'Ocazia' });
    await occasion.getByRole('button', { name: 'Cină' }).click();
    await occasion.getByRole('button', { name: 'Aniversare' }).click();
    await expect(occasion.getByRole('button', { name: 'Cină' })).toHaveAttribute('aria-pressed', 'false');
    const know = s.getByRole('group', { name: 'De știut' });
    await know.getByRole('button', { name: 'Vin cu copii' }).click();
    await know.getByRole('button', { name: 'Cineva are o alergie' }).click();
    await know.getByRole('button', { name: 'Vin cu copii' }).click();
    await s.getByLabel(/Ceva ce trebuie să știm/).fill('Tort adus de noi');
    await send.click();
    const [url] = await opened(page);
    expect(url).toMatch(WA);
    const text = decodeURIComponent(url.split('text=')[1]);
    for (const part of ['Ioana Popescu', '4 persoane', '19:30', 'luni', 'Ocazia: aniversare', 'cineva are o alergie', 'Tort adus de noi']) expect(text).toContain(part);
    expect(text).not.toContain('copii');
    await expect(s.locator('[role="status"]')).toContainText('după ce îți răspundem');
    await expect(page.locator('body')).not.toContainText(/rezervarea (este|a fost) confirmat/i);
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
    await page.goto('/');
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

  test('the contact section leads straight to the reservation calendar', async ({ page }) => {
    await page.goto('/');
    const cta = page.locator('#contact').getByRole('link', { name: 'Rezervă o masă' });
    await expect(cta).toHaveAttribute('href', '#rezervare');
    await cta.click();
    await expect(page.locator('#rezervare [data-people]').first()).toBeInViewport();
  });

  test('WhatsApp wears its own green', async ({ page }) => {
    await page.goto('/');
    const GREEN = 'rgb(37, 211, 102)'; // #25D366
    const link = page.locator('#contact a[data-whatsapp]');
    expect(await link.evaluate((a) => getComputedStyle(a).color)).toBe(GREEN);
    await expect(link.locator('svg')).toHaveCount(1);
    const s = page.locator('#rezervare');
    await s.locator('[data-slot]').first().click();
    await s.getByRole('button', { name: 'Continuă' }).click();
    const send = s.getByRole('button', { name: 'Trimite cererea pe WhatsApp' });
    expect(await send.evaluate((b) => getComputedStyle(b).backgroundColor)).toBe(GREEN);
  });

  test('the footer ends with the alcohol notice and the social pages', async ({ page }) => {
    await page.goto('/');
    const footer = page.locator('#contact');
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
    for (const where of ['#hero', '#contact .footer-col', '.site-menu-foot']) {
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
    await page.evaluate(() => document.querySelector('#povestea').scrollIntoView());
    await expect(bar).toBeVisible();
    await expect(bar.getByRole('link', { name: /Rezervă/ })).toHaveAttribute('href', '#rezervare');
    await expect(bar.getByRole('link', { name: /Sună/ })).toHaveAttribute('href', 'tel:+40773957224');
    for (const b of await bar.getByRole('link').all()) expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(44);
  });

  test('fits the phone and keeps form text at 16px', async ({ page }) => {
    await page.goto('/');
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
    await page.goto('/');
    for (const id of ['povestea', 'gusto', 'evenimente', 'galerie', 'rezervare', 'intrebari']) {
      await page.evaluate((i) => document.getElementById(i).scrollIntoView(), id);
      const h = page.locator(`#${id} h2`).first();
      await expect(h).toBeVisible();
      expect(await h.evaluate((e) => [...e.querySelectorAll('*')].concat(e).every((x) => getComputedStyle(x).opacity === '1' && !/matrix|translate/.test(getComputedStyle(x).transform.replace('none', ''))))).toBe(true);
    }
    for (const o of await page.locator('#galerie img, #povestea img').evaluateAll((els) => els.map((e) => getComputedStyle(e.parentElement).clipPath))) {
      expect(o === 'none' || /inset\(0/.test(o)).toBe(true);
    }
    expect(await page.locator('.nav-cta').evaluate((e) => getComputedStyle(e, '::before').animationName)).toBe('none');
  });
});
