import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const only = (name) => ({}, info) => test.skip(info.project.name !== name, `${name} only`);
const SITE = 'https://cannoleriatitulescu.ro/';
const SLUGS = ['', 'povestea', 'meniu', 'evenimente', 'galerie', 'contact'];
const LOCS = SLUGS.flatMap((s) => ['', 'en/', 'it/'].map((l) => `${SITE}${l}${s}`));
const LEGAL = ['informatii-juridice.html', 'politica-de-confidentialitate.html', 'politica-de-cookies.html', 'termeni-si-conditii.html', 'politica-de-rezervari.html', 'accesibilitate.html'];

test.describe('ready to publish', () => {
  test.beforeEach(only('desktop'));

  test('robots.txt lets search engines in and names the sitemap', async ({ request }) => {
    const r = await request.get('/robots.txt');
    expect(r.ok()).toBe(true);
    const text = await r.text();
    expect(text).toContain('User-agent: *');
    expect(text).not.toMatch(/^Disallow:\s*\/\s*$/m);
    expect(text).toContain(`Sitemap: ${SITE}sitemap.xml`);
  });

  test('the sitemap lists every page in its three languages; the legal pages stay out while they are noindex', async ({ request }) => {
    const xml = readFileSync('dist/sitemap.xml', 'utf8');
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    expect(locs).toEqual(LOCS);
    expect(xml.match(/hreflang="x-default"/g)).toHaveLength(LOCS.length); // every language entry lists all the others
    for (const f of LEGAL) {
      const noindex = /<meta name="robots" content="noindex/.test(await (await request.get(`/${f}`)).text());
      expect(noindex || xml.includes(SITE + f), `${f}: either noindex or in the sitemap`).toBe(true);
    }
    for (const [lang, href] of [['ro', SITE], ['en', `${SITE}en/`], ['it', `${SITE}it/`], ['x-default', SITE]]) {
      expect(xml).toContain(`hreflang="${lang}" href="${href}"`);
    }
    // /en/ and /it/ are written by the build, so only the published folder has them
    for (const loc of locs.filter((l) => process.env.SITE_DIR === 'dist' || !/\/(en|it)\//.test(l))) expect((await request.get(loc.replace(SITE, "/"))).ok()).toBe(true);
  });

  test('a missing address gets a 404 page that leads home', async ({ page }) => {
    const r = await page.goto('/pagina-care-nu-exista');
    expect(r.status()).toBe(404);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    await expect(page.getByRole('link', { name: 'Înapoi la pagina principală' })).toHaveAttribute('href', '/');
  });

  test('the tab icon is the cannolo, on every page', async ({ page, request }) => {
    for (const path of ['/', ...LEGAL.map((f) => `/${f}`)]) {
      await page.goto(path);
      await expect(page.locator('link[rel="icon"][sizes="32x32"]')).toHaveAttribute('href', /favicon-32\.png$/);
      await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute('href', /apple-touch-icon\.png$/);
    }
    for (const f of ['/favicon.ico', '/assets/branding/favicon-32.png', '/assets/branding/apple-touch-icon.png']) expect((await request.get(f)).ok()).toBe(true);
  });

  test('the gaps the owner answered are filled, with the address as Google Maps writes it', async ({ page, request }) => {
    for (const f of LEGAL) {
      const html = await (await request.get(`/${f}`)).text();
      expect(html, f).not.toContain('Bd. Nicolae Titulescu');
      expect(html, f).not.toContain('identic cu Google Maps');
      for (const gap of ['sector-adresa', 'program-oficial', 'retentie-rezervari', 'retentie-consimtamant', 'tva-preturi', 'statut-microintreprindere', 'statut-tva']) expect(html, `${f} ${gap}`).not.toContain(`data-placeholder="${gap}"`);
    }
    await page.goto('/informatii-juridice.html');
    await expect(page.locator('.legal-doc')).toContainText('Șos. Nicolae Titulescu nr. 92, Sector 1, București 011146');
    await expect(page.locator('.legal-doc')).toContainText('Luni–vineri 10:30–22:00, sâmbătă–duminică 12:30–22:00');
    await page.goto('/accesibilitate.html');
    await expect(page.locator('.legal-doc')).toContainText('5 salariați');
    await page.goto('/politica-de-confidentialitate.html');
    await expect(page.locator('#retentie + ul')).toContainText('cel mult o zi');
    await expect(page.locator('#retentie + ul')).toContainText('6 luni');
    await page.goto('/termeni-si-conditii.html');
    await expect(page.locator('.legal-doc')).toContainText('Prețurile includ TVA');
  });

  test('the three gaps we can answer are filled in the legal pages', async ({ page }) => {
    await page.goto('/informatii-juridice.html');
    await expect(page.locator('[data-placeholder="domeniu-web"]')).toHaveCount(0);
    await expect(page.locator('dd a[href="https://cannoleriatitulescu.ro/"]')).toHaveText('cannoleriatitulescu.ro');
    await page.goto('/politica-de-cookies.html');
    await expect(page.locator('[data-placeholder="servicii-lansare"]')).toHaveCount(0);
    await page.goto('/termeni-si-conditii.html');
    await expect(page.locator('[data-placeholder="confirmare-alcool"]')).toHaveCount(0);
    await expect(page.locator('#alcool + p')).toContainText('include băuturi alcoolice');
  });
});
