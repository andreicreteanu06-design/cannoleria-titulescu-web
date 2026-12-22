import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { upcoming, past, eventsHtml, pastHtml, eventNodes } from '../js/events.js';

const LIST = JSON.parse(readFileSync('data/events.json', 'utf8')).events;
const NOW = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Bucharest' });
const DATED = { title: 'Serata di prova', text: 'O seară <de> probă.', date: '2027-01-15', time: '19:00', page: 'serata-di-prova' };
const PAST = { title: 'Serata passata', text: 'A fost.', date: '2020-01-15', page: 'serata-passata' };
const SOON = { title: 'Serata futura', text: 'Vine.' };
const WORDS = { t: (s) => s, locale: 'ro-RO', asset: (p) => p };

test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'desktop only'));

test('dated evenings come first, one without a date says so', () => {
  const list = upcoming([SOON, PAST, DATED], '2027-01-15'); // on its own day it is still up
  expect(list.map((e) => e.title)).toEqual(['Serata di prova', 'Serata futura']);
  const html = eventsHtml(list, WORDS);
  expect(html).toContain('datetime="2027-01-15T19:00"');
  expect(html).toContain('href="serata-di-prova"');
  expect(html).toContain('O seară &#60;de&#62; probă.');
  expect(html.match(/Data urmează/g)).toHaveLength(1);
});

test('a past evening moves to the other list, the latest first, with its year and no booking button', () => {
  const older = { title: 'Serata vecchia', text: 'A fost demult.', date: '2019-03-02' };
  const list = past([older, SOON, PAST, DATED], '2027-01-15');
  expect(list.map((e) => e.title)).toEqual(['Serata passata', 'Serata vecchia']);
  const html = pastHtml(list, WORDS);
  expect(html).toContain('ianuarie 2020');
  expect(html).not.toMatch(/<a /);
});

test('search engines get only evenings that have a date', () => {
  const nodes = eventNodes([SOON, DATED], { t: (s) => s, url: 'https://x.ro/', restaurant: 'https://x.ro/#restaurant' });
  expect(nodes).toHaveLength(1);
  expect(nodes[0]).toMatchObject({ '@type': 'Event', name: 'Serata di prova', startDate: '2027-01-15T19:00', url: 'https://x.ro/serata-di-prova', location: { '@id': 'https://x.ro/#restaurant' } });
});

test('the page shows what is coming and what has been, side by side, and closes with the guest\'s own event', async ({ page }) => {
  await page.goto('/evenimente');
  const [next, gone] = [page.locator('#viitoare'), page.locator('#trecute')];
  await expect(next.getByRole('heading', { name: 'Evenimente viitoare' })).toBeVisible();
  await expect(gone.getByRole('heading', { name: 'Evenimente trecute' })).toBeVisible();
  await expect(next.locator('.event')).toHaveCount(upcoming(LIST, NOW).length);
  await expect(gone.locator('.event')).toHaveCount(past(LIST, NOW).length);
  for (const width of [1440, 628]) {
    await page.setViewportSize({ width, height: 900 });
    const [a, b] = await page.locator('.events-grid').evaluate((g) => [...g.children].map((c) => { const { x, y, right } = c.getBoundingClientRect(); return { x, y, right }; }));
    expect(b.x, `${width}px`).toBeGreaterThan(a.right);
    expect(b.y).toBe(a.y);
  }
  expect(await page.locator('main > section').evaluateAll((s) => s.map((e) => e.id))).toEqual(['evenimente', 'grupuri']);
  const own = page.locator('#grupuri');
  await expect(own.getByRole('heading', { name: 'Ai tu un eveniment?' })).toBeVisible();
  expect(await own.getByRole('link', { name: 'Scrie-ne pe WhatsApp' }).getAttribute('href')).toMatch(/^https:\/\/wa\.me\/40773957224\?text=.*grup/);
});

test('each evening lands in its own column, and an empty column says what will be there', async ({ page }) => {
  await page.route('**/data/events.json', (r) => r.fulfill({ json: { events: [PAST, { ...DATED, date: '2099-01-15' }] } }));
  await page.goto('/evenimente');
  await expect(page.locator('#viitoare .event-title')).toHaveText('Serata di prova');
  await expect(page.locator('#trecute .event-title')).toHaveText('Serata passata');
  await expect(page.getByRole('link', { name: 'Detalii și rezervări' })).toHaveAttribute('href', /serata-di-prova$/);
  await expect(page.locator('.events-none:visible')).toHaveCount(0);
  await page.unroute('**/data/events.json');
  await page.route('**/data/events.json', (r) => r.fulfill({ json: { events: [] } }));
  await page.goto('/evenimente');
  await expect(page.locator('.event')).toHaveCount(0);
  await expect(page.locator('#viitoare .events-none')).toHaveText('Următorul eveniment îl anunțăm aici.');
  await expect(page.locator('#trecute .events-none')).toHaveText('Evenimentele care au trecut rămân aici.');
});
