import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// The owner keeps the menu in the "Meniu" tab of the Google Sheet. From there it takes three steps to the page, each checked here:
// the Apps Script (google-apps-script/Meniu.gs), the small worker on Cloudflare (scripts/menu-worker.mjs), and the site itself.
const only = (name) => ({}, info) => test.skip(info.project.name !== name, `${name} only`);
const json = (f) => JSON.parse(readFileSync(f, 'utf8'));
const menu = json('data/menu.json');
const sections = (m) => m.chapters.flatMap((c) => c.sections);
const items = (m) => sections(m).flatMap((s) => s.items.map((i) => ({ section: s.title, ...i })));

// A Google Sheet in memory: the values are real, the looks are ignored, and a method Google does not have is an error.
const LOOKS = ['setNumberFormat', 'setFontColor', 'setFontWeight', 'setBackground', 'setWrap', 'setVerticalAlignment', 'setNotes', 'setDataValidation', 'insertCheckboxes'];
const looks = (names) => { const o = {}; for (const n of names) o[n] = () => o; return o; };
function sheet() {
  const cells = [];
  const range = (row, col, rows = 1, cols = 1) => {
    const put = (f) => { for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) (cells[row + r] ??= [])[col + c] = f(r, c); return self; };
    const self = {
      getSheet: () => tab, getRow: () => row, getColumn: () => col, getLastRow: () => row + rows - 1, getLastColumn: () => col + cols - 1,
      getValues: () => Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => cells[row + r]?.[col + c] ?? '')),
      setValues: (v) => { expect([v.length, ...new Set(v.map((x) => x.length))]).toEqual([rows, cols]); return put((r, c) => v[r][c]); },
      setValue: (v) => put(() => v),
    };
    for (const n of LOOKS) self[n] = () => self;
    return self;
  };
  let exists = false;
  const tab = {
    ...looks(['setConditionalFormatRules', 'setColumnWidth', 'setFrozenRows']),
    getName: () => 'Meniu', getRange: range,
    getLastRow: () => Math.max(0, cells.findLastIndex((r) => r?.some((v) => v !== '' && v !== false))),
    getDataRange: () => range(1, 1, Math.max(1, cells.length - 1), 11),
  };
  const said = [];
  const g = vm.createContext({
    console: { error() {} },
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ({
        getSheetByName: (n) => { if (n !== 'Meniu') throw new Error(`the menu reached for the tab ${n}`); return exists ? tab : null; },
        insertSheet: () => { exists = true; return tab; },
      }),
      newDataValidation: () => looks(['requireValueInList', 'setAllowInvalid', 'setHelpText', 'build']), newConditionalFormatRule: () => looks(['whenTextEqualTo', 'whenCellNotEmpty', 'setBackground', 'setRanges', 'build']),
    },
    LanguageApp: { translate: (text, from, to) => { said.push(text); if (text.includes('fără net')) throw new Error('quota'); return `[${to}] ${text}`; } },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (text) => ({ setMimeType: () => JSON.parse(text) }) },
  });
  for (const f of ['Rezervari.gs', 'Meniu.gs']) vm.runInContext(readFileSync(`google-apps-script/${f}`, 'utf8'), g);
  // What the owner does: type in a cell, or paste several, and Google calls onEdit.
  const type = (row, col, values) => {
    const v = Array.isArray(values) ? values : [[values]];
    range(row, col, v.length, v[0].length).setValues(v);
    g.onEdit({ range: range(row, col, v.length, v[0].length) });
  };
  const row = (r) => range(r, 1, 1, 11).getValues()[0];
  return { g, type, row, said, published: () => g.doGet().dishes, find: (name) => cells.findIndex((r) => r?.[2] === name) };
}
const [SECTION, NAME, DESC, SIZE, PRICE, HIDE, STATE, EN_NAME, EN_DESC, IT_NAME, IT_DESC] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const ready = () => { const s = sheet(); s.g.pregatesteMeniul(); return s; };

test.describe('the Meniu tab', () => {
  test.beforeEach(only('desktop'));

  test('starts with the whole menu of the site, translations included', () => {
    const s = ready();
    const out = s.published();
    expect(out.map(({ en, it, ...d }) => d)).toEqual(items(menu).map((i) => ({ section: i.section, name: i.name, desc: i.desc ?? '', size: i.size ?? '', price: i.price })));
    for (const lang of ['en', 'it']) {
      const dict = json(`data/i18n/${lang}.json`);
      for (const d of out) {
        expect(d[lang].name || d.name, d.name).toBe(dict[d.name]);
        if (d.desc) expect(d[lang].desc, d.name).toBe(dict[d.desc]);
      }
    }
  });

  test('is never written over once the owner has it', () => {
    const s = ready();
    s.type(s.find('Margherita'), PRICE, '52');
    s.g.pregatesteMeniul();
    expect(s.published().find((d) => d.name === 'Margherita').price).toBe(52);
  });

  test('a new dish appears as soon as it has a section, a name and a price, and says what is missing until then', () => {
    const s = ready();
    const at = 150;
    s.type(at, NAME, 'Pinsa cu pui');
    expect(s.row(at)[STATE - 1]).toMatch(/secțiunea/i);
    s.type(at, SECTION, 'Pinsa gourmet');
    expect(s.row(at)[STATE - 1]).toMatch(/prețul/i);
    expect(s.published().some((d) => d.name === 'Pinsa cu pui')).toBe(false);
    s.type(at, DESC, '  Pui,  mozzarella și rucola ');
    s.type(at, SIZE, '430 g');
    s.type(at, PRICE, '59 lei');
    expect(s.row(at)[STATE - 1]).toBe('Pe site');
    expect(s.published().at(-1)).toEqual({ section: 'Pinsa gourmet', name: 'Pinsa cu pui', desc: 'Pui, mozzarella și rucola', size: '430 g', price: 59,
      en: { name: '[en] Pinsa cu pui', desc: '[en] Pui, mozzarella și rucola' }, it: { name: '[it] Pinsa cu pui', desc: '[it] Pui, mozzarella și rucola' } });
  });

  test('takes prices the way people write them, and refuses what is not a price', () => {
    const s = ready();
    const at = s.find('Margherita');
    for (const [typed, price] of [['48', 48], [48, 48], [' 52 lei', 52], ['52 RON', 52], ['12/25', '12 / 25'], ['12 / 25', '12 / 25']]) {
      s.type(at, PRICE, typed);
      expect(s.published().find((d) => d.name === 'Margherita')?.price, String(typed)).toBe(price);
    }
    for (const typed of ['', '0', '-5', '48,5', 'la cerere', '48 euro', '=1+1', new Date()]) {
      s.type(at, PRICE, typed);
      expect(s.published().some((d) => d.name === 'Margherita'), String(typed)).toBe(false);
      expect(s.row(at)[STATE - 1], String(typed)).toMatch(/prețul/i);
    }
  });

  test('Ascunde takes a dish off the site and brings it back', () => {
    const s = ready();
    const at = s.find('Diavola');
    s.type(at, HIDE, true);
    expect(s.row(at)[STATE - 1]).toBe('Ascuns');
    expect(s.published().some((d) => d.name === 'Diavola')).toBe(false);
    s.type(at, HIDE, false);
    expect(s.published().some((d) => d.name === 'Diavola')).toBe(true);
  });

  test('translates new ingredients, leaves Italian names alone and keeps the corrections made by hand', () => {
    const s = ready();
    const at = s.find('Margherita');
    s.type(at, DESC, 'Sos de roșii, mozzarella și busuioc');
    expect(s.row(at)[EN_DESC - 1]).toBe('[en] Sos de roșii, mozzarella și busuioc');
    s.type(at, EN_DESC, 'Tomato, mozzarella, basil');
    s.type(at, PRICE, '50');
    expect(s.row(at)[EN_DESC - 1]).toBe('Tomato, mozzarella, basil');
    s.type(at, NAME, 'Regina');
    expect([s.row(at)[EN_NAME - 1], s.row(at)[IT_NAME - 1]]).toEqual(['', '']);
    s.type(at, DESC, '');
    expect([s.row(at)[EN_DESC - 1], s.row(at)[IT_DESC - 1]]).toEqual(['', '']);
    s.type(at, DESC, 'Ceva fără net'); // the translation service is out: the dish still goes on the site
    expect(s.row(at)[STATE - 1]).toBe('Pe site');
  });

  test('several rows pasted at once, an emptied row and too long a text', () => {
    const s = ready();
    s.type(160, SECTION, [['Bere', 'Bere nouă', '', '330 ml', '19'], ['Bere', 'Bere veche', '', '330 ml', ''], ['Bere rece', 'X', '', '', '1']]);
    expect([160, 161, 162].map((r) => s.row(r)[STATE - 1])).toEqual(['Pe site', expect.stringMatching(/prețul/i), expect.stringMatching(/secțiunea/i)]);
    s.type(160, SECTION, [['', '', '', '', '']]);
    expect(s.row(160).slice(6)).toEqual(['', '', '', '', '']);
    s.type(161, SECTION, [['Bere', 'B'.repeat(81), '', '', '9']]);
    expect(s.row(161)[STATE - 1]).toMatch(/numele e prea lung/i);
    s.type(161, SECTION, [['Bere', 'Bere', 'i'.repeat(221), '', '9']]);
    expect(s.row(161)[STATE - 1]).toMatch(/ingredientele sunt prea lungi/i);
  });

  test('other tabs are none of its business', () => {
    const s = ready();
    expect(() => s.g.onEdit({ range: { getSheet: () => ({ getName: () => 'Rezervări' }) } })).not.toThrow();
    expect(sheet().published()).toEqual([]); // the tab is not there yet
  });
});

// The worker with Cloudflare's services played by stand-ins.
async function cloudflare(answer, { now = 0 } = {}) {
  const worker = await import(`../scripts/menu-worker.mjs?${Math.random()}`);
  const store = new Map();
  const seen = { google: 0, clock: 1e12 + now };
  const real = { fetch: globalThis.fetch, caches: globalThis.caches, now: Date.now };
  globalThis.fetch = async () => { seen.google++; const a = answer(); if (a instanceof Error) throw a; return a instanceof Promise ? a : new Response(typeof a === 'string' ? a : JSON.stringify(a)); };
  globalThis.caches = { default: { match: async (k) => store.get(String(k))?.clone(), put: async (k, r) => { store.set(String(k), r); } } };
  Date.now = () => seen.clock;
  const waiting = [];
  const env = { ASSETS: { fetch: async (r) => (String(r.url ?? r).endsWith('/data/menu.json') ? new Response(JSON.stringify(menu)) : new Response('the page')) } };
  const get = async (path = '/data/menu.json') => {
    const res = await worker.default.fetch(new Request(`https://x.ro${path}`), env, { waitUntil: (p) => waiting.push(p) });
    await Promise.all(waiting.splice(0));
    return res;
  };
  return { worker, seen, get, restore: () => { globalThis.fetch = real.fetch; globalThis.caches = real.caches; Date.now = real.now; } };
}
const dish = (over = {}) => ({ section: 'Pinsa romana', name: 'Nouă', desc: 'Sos', size: '400 g', price: 51, en: { name: '', desc: 'Sauce' }, it: { name: '', desc: 'Salsa' }, ...over });

test.describe('the worker that brings the menu to the site', () => {
  test.beforeEach(only('desktop'));

  test('puts the dishes of the Sheet in the order of the menu, and leaves out what is empty', async () => {
    const cf = await cloudflare(() => ({ ok: true, dishes: [dish({ section: 'Bere', name: 'Birra' }), dish(), dish({ name: 'A doua' })] }));
    try {
      const res = await cf.get();
      const m = await res.json();
      expect(m.chapters.map((c) => [c.id, c.sections.map((s) => [s.title, s.items.map((i) => i.name)])])).toEqual([['pinsa', [['Pinsa romana', ['Nouă', 'A doua']]]], ['vino', [['Bere', ['Birra']]]]]);
      expect(m.allergens).toEqual(menu.allergens);
      expect(res.headers.get('content-type')).toContain('application/json');
      expect(res.headers.get('x-content-type-options')).toBe('nosniff');
      expect(res.headers.get('cache-control')).toBe('no-cache');
    } finally { cf.restore(); }
  });

  test('asks Google at most once a minute, then shows the change', async () => {
    let price = 51;
    const cf = await cloudflare(() => ({ ok: true, dishes: [dish({ price })] }));
    const now = async () => sections(await (await cf.get()).json())[0].items[0].price;
    try {
      expect(await now()).toBe(51);
      price = 55;
      cf.seen.clock += 30_000;
      expect(await now()).toBe(51);
      expect(cf.seen.google).toBe(1);
      cf.seen.clock += 31_000;
      expect(await now()).toBe(55);
    } finally { cf.restore(); }
  });

  test('keeps the last good menu when Google fails, and the published file when there is none', async () => {
    let answer = { ok: true, dishes: [dish()] };
    const cf = await cloudflare(() => answer);
    const names = async () => items(await (await cf.get()).json()).map((i) => i.name);
    try {
      expect(await names()).toEqual(['Nouă']);
      for (const bad of [new Error('down'), '<!doctype html>Nu a fost găsită funcția scriptului: doGet', { ok: true, dishes: [] }, { ok: false }, { ok: true, dishes: 'x' },
        { ok: true, dishes: [null, {}, dish({ section: 'Altceva' }), dish({ name: '' }), dish({ price: 'gratis' })] }]) {
        answer = bad;
        cf.seen.clock += 61_000;
        expect(await names(), String(bad.message ?? JSON.stringify(bad))).toEqual(['Nouă']);
      }
    } finally { cf.restore(); }
    const empty = await cloudflare(() => new Error('down'));
    try { expect(await (await empty.get()).json()).toEqual(menu); } finally { empty.restore(); }
  });

  test('a slow Google does not keep the guest waiting', async () => {
    const cf = await cloudflare(() => new Promise((r) => { setTimeout(() => r(new Response(JSON.stringify({ ok: true, dishes: [dish()] }))), 4000); }));
    const from = performance.now();
    try {
      const { default: w } = cf.worker;
      const res = await w.fetch(new Request('https://x.ro/data/menu.json'), { ASSETS: { fetch: async () => new Response(JSON.stringify(menu)) } }, { waitUntil() {} });
      expect(await res.json()).toEqual(menu);
      expect(performance.now() - from).toBeLessThan(3200);
    } finally { cf.restore(); }
  });

  test('leaves every other address to the site, and the build ships it with its address', async () => {
    const cf = await cloudflare(() => new Error('never asked'));
    try { expect(await (await cf.get('/meniu')).text()).toBe('the page'); expect(cf.seen.google).toBe(0); } finally { cf.restore(); }
    expect(json('dist/_routes.json')).toEqual({ version: 1, include: ['/data/menu.json'], exclude: [] });
    const url = readFileSync('index.html', 'utf8').match(/data-booking-url="([^"]+)"/)[1];
    expect(readFileSync('dist/_worker.js', 'utf8')).toContain(`'${url}'`);
  });
});

// The site, given a menu the owner has changed.
const changed = () => {
  const m = structuredClone(menu);
  const s = (title) => sections(m).find((x) => x.title === title);
  s('Pinsa romana').items[0].price = 41; // Margherita, the cheapest
  s('Pinsa romana').items.push({ name: 'Pinsa cu pui', desc: 'Pui, mozzarella și rucola', size: '430 g', price: 75, en: { name: 'Chicken pinsa', desc: 'Chicken, mozzarella and rocket' }, it: { name: 'Pinsa al pollo', desc: 'Pollo, mozzarella e rucola' } });
  s('Bere').items.push({ name: 'Bere fără ingrediente', size: '330 ml', price: 19 });
  const find = (name) => sections(m).flatMap((x) => x.items).find((i) => i.name === name);
  const crudo = find('Crudo'); // a favourite with a photo
  crudo.name = 'Crudo nou'; delete crudo.desc;
  const trufe = find('Trufe, cotto'); // another, without ingredients
  delete trufe.desc;
  return m;
};
const serve = (page, m) => page.route('**/data/menu.json', (r) => r.fulfill({ json: m }));
const errorsOf = (page) => { const e = []; page.on('pageerror', (x) => e.push(x.message)); return e; };

test.describe('the site with a changed menu', () => {
  test('the book prints the new dishes and prices, on pages that hold them', async ({ page }) => {
    test.skip(test.info().project.name === 'reduced-motion', 'desktop and phone');
    const errors = errorsOf(page);
    await serve(page, changed());
    await page.goto('/meniu');
    const book = page.locator('#meniu [data-book]');
    await page.locator('#meniu').scrollIntoViewIfNeeded();
    const pui = book.locator('.dish', { hasText: 'Pinsa cu pui' });
    await expect(pui.locator('.dish-price')).toHaveText('75 lei');
    await expect(pui.locator('.dish-desc')).toHaveText('Pui, mozzarella și rucola, 430 g');
    await expect(book.locator('.dish')).toHaveCount(items(menu).length + 2);
    // the same type and spacing as a dish that was always there
    const look = (l) => l.first().evaluate((el) => ['.dish-name', '.dish-price', '.dish-desc'].map((q) => { const c = getComputedStyle(el.querySelector(q)); return [c.fontFamily, c.fontSize, c.fontWeight, c.lineHeight, c.color]; }).concat([[getComputedStyle(el).marginBottom]]));
    expect(await look(pui)).toEqual(await look(book.locator('.dish', { hasText: 'Margherita' })));
    expect(errors).toEqual([]);
  });

  test('very long texts stay on the paper', async ({ page }) => {
    test.skip(test.info().project.name === 'reduced-motion', 'desktop and phone');
    const m = structuredClone(menu);
    for (const s of sections(m)) {
      s.items.push({ name: 'Pinsa cu cremă de fistic, burrata artizanală, mortadella și ulei de trufe albe', desc: 'Ingrediente foarte multe, '.repeat(8).trim(), size: '250 ml / 500 ml / 750 ml', price: '1200 / 2500 / 3500' });
      s.items.push({ name: 'Un'.repeat(40), desc: 'x'.repeat(220), price: 9999 });
    }
    await serve(page, m);
    await page.goto('/meniu');
    await page.locator('#meniu').scrollIntoViewIfNeeded();
    await expect(page.locator('#meniu .dish').first()).toBeAttached();
    const spills = await page.locator('#meniu [data-page]').evaluateAll((ps) => ps.filter((p) => p.scrollHeight > p.clientHeight + 1 || p.scrollWidth > p.clientWidth + 1).map((p) => p.dataset.page));
    expect(spills).toEqual([]);
    const cut = await page.locator('#meniu .dish').evaluateAll((ds) => ds.filter((d) => [...d.querySelectorAll('.dish-name, .dish-price, .dish-desc')].some((x) => x.offsetLeft + x.offsetWidth > d.offsetLeft + d.offsetWidth + 1)).length);
    expect(cut).toBe(0);
  });

  test('a guest reads the new dish in English and Italian', async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop', 'desktop only');
    await serve(page, changed());
    for (const [lang, name, desc] of [['en', 'Chicken pinsa', 'Chicken, mozzarella and rocket, 430 g'], ['it', 'Pinsa al pollo', 'Pollo, mozzarella e rucola, 430 g']]) {
      await page.goto(`/meniu?lang=${lang}`);
      await page.locator('#meniu').scrollIntoViewIfNeeded();
      await expect(page.locator('#meniu .dish', { hasText: name }).locator('.dish-desc')).toHaveText(desc);
    }
  });

  test('the home page follows: the price answer, the favourites, the assistant', async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop', 'desktop only');
    const errors = errorsOf(page);
    await serve(page, changed());
    await page.goto('/');
    await expect(page.locator('[data-faq="price"] p')).toContainText('Pinsa romana costă între 41 și 75 de lei');
    const favs = page.locator('#preferate [data-fav-name]');
    await page.locator('#preferate').scrollIntoViewIfNeeded();
    await expect(favs).toHaveCount(4); // the renamed one has lost its photo, the others stay
    await page.goto('/contact'); // the assistant's button waits behind the film on the home page
    await page.getByRole('button', { name: 'Asistentul Cannoleria' }).click();
    await page.getByLabel('Întrebarea ta').fill('cat costa pinsa cu pui?');
    await page.keyboard.press('Enter');
    await expect(page.locator('.assist-log')).toContainText('Pinsa cu pui, 75 lei');
    expect(errors).toEqual([]);
  });

  test('sections left without anything to show step aside', async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop', 'desktop only');
    const errors = errorsOf(page);
    const m = structuredClone(menu);
    m.chapters = m.chapters.filter((c) => c.id === 'caffe');
    await serve(page, m);
    await page.goto('/');
    await page.evaluate(() => document.getElementById('preferate').scrollIntoView());
    await expect(page.locator('#preferate')).toBeHidden();
    await expect(page.locator('[data-trays]')).toBeHidden();
    await page.goto('/meniu');
    await page.locator('#meniu').scrollIntoViewIfNeeded();
    await expect(page.locator('#meniu .dish').first()).toBeAttached();
    expect(errors).toEqual([]);
  });
});
