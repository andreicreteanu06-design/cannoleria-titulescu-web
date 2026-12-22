import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

// What a crawler that runs no JavaScript gets from the published folder (dist/), in each language.
const only = (name) => ({}, info) => test.skip(info.project.name !== name, `${name} only`);
const SITE = 'https://cannoleriatitulescu.ro/';
const menu = JSON.parse(readFileSync('data/menu.json', 'utf8'));
const dict = { en: JSON.parse(readFileSync('data/i18n/en.json', 'utf8')), it: JSON.parse(readFileSync('data/i18n/it.json', 'utf8')) };
const ITEMS = menu.chapters.flatMap((c) => c.sections.flatMap((s) => s.items));
const raw = (f) => readFileSync(`dist/${f}`, 'utf8');
const node = (html, type) => JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'].find((n) => n['@type'] === type);
const PAGES = { ro: ['index.html', SITE], en: ['en/index.html', `${SITE}en/`], it: ['it/index.html', `${SITE}it/`] };
const MENU_PAGES = { ro: 'meniu.html', en: 'en/meniu.html', it: 'it/meniu.html' };
const LOCS = ['', 'povestea', 'meniu', 'evenimente', 'galerie', 'contact'].flatMap((s) => ['', 'en/', 'it/'].map((l) => `${SITE}${l}${s}`));

test.describe('readable without JavaScript', () => {
  test.beforeEach(only('desktop'));

  test('each language has its own page, already in that language, with canonical and alternates in the HTML', () => {
    for (const [lang, [file, url]] of Object.entries(PAGES)) {
      const html = raw(file);
      expect(html, file).toContain(`<html lang="${lang}" data-prerendered="${lang}"`);
      expect(html).toContain(`<link rel="canonical" href="${url}">`);
      for (const [l, [, u]] of Object.entries(PAGES)) expect(html).toContain(`<link rel="alternate" hreflang="${l}" href="${u}">`);
      expect(html).toContain(`<link rel="alternate" hreflang="x-default" href="${SITE}">`);
      expect(html).not.toContain('?lang=');
      if (lang === 'ro') continue;
      expect(html).toContain(`<title>${dict[lang]['Cannoleria Titulescu · Pinsa romana în Sectorul 1, București']}</title>`);
      expect(html).toContain(dict[lang]['Cât costă o pinsa?'] ?? 'missing key');
      expect(html).not.toMatch(/(src|href)="(assets|css|js|data)\//); // one folder down, every path climbs back up
    }
  });

  test('the whole menu, with prices, is in the HTML of the menu page in every language, and only there', () => {
    for (const [lang, [home]] of Object.entries(PAGES)) expect(raw(home), home).not.toContain('data-menu-static');
    for (const [lang, file] of Object.entries(MENU_PAGES)) {
      const html = raw(file);
      const block = html.slice(html.indexOf('data-menu-static'), html.indexOf('</details>', html.indexOf('data-menu-static')));
      for (const i of ITEMS) expect(block, `${lang} ${i.name}`).toContain(`${i.price} lei`);
      if (lang !== 'ro') expect(block).toContain(dict[lang]['Sos de roșii și mozzarella']);
    }
  });

  test('every page says which restaurant it belongs to; the menu data sits on the menu page', () => {
    for (const lang of ['', 'en/', 'it/']) for (const page of ['index', 'povestea', 'meniu', 'evenimente', 'galerie', 'contact']) {
      const html = raw(`${lang}${page}.html`);
      const ld = node(html, 'Restaurant');
      expect(ld['@id'], page).toBe(`${SITE}#restaurant`);
      expect(ld.address.postalCode).toBe('011146');
      expect(ld.geo).toEqual({ '@type': 'GeoCoordinates', latitude: 44.4520978, longitude: 26.0712413 });
      expect(ld.telephone).toBe('+40773957224');
      expect(ld.sameAs).toEqual(['https://cannoleria.ro/cannoleria-titulescu/', 'https://www.instagram.com/cannoleria.titulescu/', 'https://www.tiktok.com/@cannoleria.titulescu']);
      expect(ld.specialOpeningHoursSpecification.map((s) => s.validFrom)).toEqual(['2026-12-25', '2026-12-26']);
      expect(ld.priceRange).toBe('48–64 lei'); // one pinsa, from the menu
      expect(ld.potentialAction.target).toContain('#rezervare');
      expect(html).not.toMatch(/aggregateRating|"review"/);
      // the trail back to the home page, everywhere but on it
      const trail = node(html, 'BreadcrumbList');
      if (page === 'index') expect(trail).toBeUndefined();
      else expect(trail.itemListElement.map((i) => i.item)).toEqual([`${SITE}${lang}`, `${SITE}${lang}${page}`]);
      const menuNode = node(html, 'Menu');
      if (page !== 'meniu') { expect(menuNode, page).toBeUndefined(); continue; }
      const items = menuNode.hasMenuSection.flatMap((s) => s.hasMenuSection.flatMap((x) => x.hasMenuItem));
      expect(items.map((i) => i.offers.price)).toEqual(ITEMS.map((i) => i.price));
      if (lang) expect(items[0].description).toBe(dict[lang.slice(0, 2)][ITEMS[0].desc]);
      expect(ld.hasMenu['@id']).toBe(menuNode['@id']);
    }
  });

  test('the questions data repeats the answers printed on the home page, in its language', () => {
    for (const [lang, [file]] of Object.entries(PAGES)) {
      const html = raw(file);
      const qa = node(html, 'FAQPage').mainEntity;
      expect(qa.length, lang).toBe((html.match(/<details data-faq/g) ?? []).length);
      for (const q of qa) {
        expect(html).toContain(`<summary>${q.name}</summary>`);
        expect(q.acceptedAnswer.text.length).toBeGreaterThan(20);
        expect(q.acceptedAnswer.text).not.toMatch(/[<{]/);
      }
    }
    const about = node(raw('index.html'), 'FAQPage').mainEntity.find((q) => q.name === 'Ce este pinsa romana?');
    expect(about.acceptedAnswer.text).toContain('orez, grâu și soia');
  });

  test('a shared link shows the right page, picture and language', () => {
    for (const [lang, [file, url]] of Object.entries(PAGES)) {
      const html = raw(file);
      expect(html, lang).toContain(`<meta property="og:url" content="${url}">`);
      expect(html).toContain(`<meta property="og:image" content="${SITE}assets/img/share.jpg">`);
      expect(html).toContain('<meta name="twitter:card" content="summary_large_image">');
    }
    for (const f of LOCS.map((u) => u.slice(SITE.length))) { // what Google shows under the title, uncut
      const d = raw(`${f === '' || f.endsWith('/') ? `${f}index` : f}.html`).match(/name="description" content="([^"]*)"/)[1];
      expect(d.length, `${f}: ${d}`).toBeLessThanOrEqual(160);
    }
  });

  test('llms.txt and the sitemap point to the three language pages', () => {
    const txt = raw('llms.txt');
    for (const fact of ['# Cannoleria Titulescu', 'Șos. Nicolae Titulescu 92', '0773 957 224', '10:30–22:00', `${SITE}en/`, `${SITE}it/`, 'Margherita: 48 lei']) expect(txt).toContain(fact);
    const xml = raw('sitemap.xml');
    expect([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])).toEqual(LOCS);
  });
});

test.describe('the published English page in a browser', () => {
  test.beforeEach(only('desktop'));
  test.skip(process.env.SITE_DIR !== 'dist', 'needs SITE_DIR=dist');

  test('works from /en/: no missing words, the book replaces the static menu, links keep the language', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/en/');
    await page.locator('#meniu').scrollIntoViewIfNeeded(); // the book is built when the menu comes near
    await expect(page.locator('[data-book]')).toBeAttached();
    await expect(page.locator('[data-menu-static]')).toHaveCount(0);
    expect(await page.evaluate(() => [...window.__i18nMissing])).toEqual([]);
    // no Romanian sentence that has an English translation is left on the built page
    const leftover = await page.evaluate(async () => {
      const dict = await (await fetch('/data/i18n/en.json')).json();
      const norm = (s) => s.replace(/\s+/g, ' ').trim();
      const out = [];
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        const s = norm(n.nodeValue);
        if (s && dict[s] && dict[s] !== s && !n.parentElement.closest('[lang="it"], [lang="ro"], [translate="no"], script, style, noscript, [data-lang]')) out.push(s);
      }
      return out;
    });
    expect(leftover).toEqual([]);
    expect(errors).toEqual([]);
    await page.locator('[data-open-consent]').click();
    await page.locator('.consent-dialog-intro a').click();
    await expect(page.locator('.legal-doc')).toHaveAttribute('lang', 'en');
  });
});
