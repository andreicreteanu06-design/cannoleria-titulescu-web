import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

// The menu file is the single source: every item in the book must come from it, read off the printed menu.
const menu = () => JSON.parse(readFileSync('data/menu.json', 'utf8'));
const allItems = (m) => m.chapters.flatMap((c) => c.sections.flatMap((s) => s.items));
const only = (name) => ({}, info) => test.skip(info.project.name !== name, `${name} only`);

const book = (page) => page.locator('#meniu [data-book]');
// Pages the reader can see right now are the only ones not made inert.
const shown = (page) => page.locator('#meniu [data-page]:not([inert])');
const status = (page) => page.locator('#meniu [data-book-status]');
const next = (page) => page.getByRole('button', { name: 'Pagina următoare' });
const prev = (page) => page.getByRole('button', { name: 'Pagina anterioară' });

// The book lives on the menu page.
async function gotoMenu(page) {
  await page.goto('/meniu');
  await page.locator('#meniu').scrollIntoViewIfNeeded();
}

async function openBook(page) {
  await page.goto('/meniu');
  await page.locator('#meniu').scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: 'Deschide meniul' }).click();
}

const overflowing = (page) => book(page).locator('[data-page]').evaluateAll((ps) =>
  ps.filter((p) => p.scrollHeight > p.clientHeight + 1).map((p) => p.dataset.page));

test.describe('menu data', () => {
  test.beforeEach(only('desktop'));

  test('names its source and gives every item a name and a price', () => {
    const m = menu();
    expect(m.source).toMatch(/meniul tipărit/i);
    expect(m.retrieved).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    for (const c of m.chapters) {
      expect(c.id).toMatch(/^[a-z]+$/);
      for (const s of c.sections) {
        expect(new Set(s.items.map((i) => i.name)).size).toBe(s.items.length);
        for (const i of s.items) {
          expect(i.name.length).toBeGreaterThan(1);
          expect(String(i.price)).toMatch(/^\d+( \/ \d+)?$/);
        }
      }
    }
  });
});

test.describe('menu book on desktop', () => {
  test.beforeEach(only('desktop'));

  test('waits closed on its cover with an invitation to open it', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await gotoMenu(page);
    await expect(shown(page)).toHaveCount(1);
    await expect(shown(page).first()).toHaveAttribute('data-page', 'cover');
    await expect(shown(page).first().getByRole('img', { name: /Cannoleria/ })).toBeAttached();
    await expect(shown(page).first()).toContainText('Titulescu');
    await expect(page.getByRole('button', { name: 'Deschide meniul' })).toBeVisible();
    await expect(status(page)).toHaveText('Coperta');
    expect(errors).toEqual([]);
  });

  test('opens on the contents and turns pages with buttons and arrow keys', async ({ page }) => {
    await openBook(page);
    await expect(shown(page)).toHaveCount(2);
    await expect(shown(page).first()).toContainText('Cuprins');
    await expect(status(page)).toHaveText(/^Paginile 1–2 din \d+$/);
    await next(page).click();
    await expect(status(page)).toHaveText(/^Paginile 3–4 din \d+$/);
    await page.keyboard.press('ArrowRight');
    await expect(status(page)).toHaveText(/^Paginile 5–6 din \d+$/);
    await page.keyboard.press('ArrowLeft');
    await prev(page).click();
    await expect(status(page)).toHaveText(/^Paginile 1–2 din \d+$/);
    await prev(page).click();
    await expect(status(page)).toHaveText('Coperta');
  });

  test('jumps from the contents to each chapter', async ({ page }) => {
    await openBook(page);
    for (const c of menu().chapters) {
      await shown(page).getByRole('button', { name: c.name, exact: true }).click();
      await expect(shown(page).getByRole('heading', { name: c.name, exact: true })).toBeVisible();
      await page.getByRole('button', { name: 'Cuprins' }).click();
    }
  });

  test('the left page takes a real mouse click', async ({ page }) => {
    await openBook(page);
    await page.waitForTimeout(1200); // let the cover finish turning
    const link = shown(page).getByRole('button', { name: 'Alergeni', exact: true });
    const at = await link.evaluate((b) => { const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    // What a person's click would land on, not what a script dispatches to.
    expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y).closest('[data-goto]')?.dataset.goto, at)).toBe('alergeni');
    await page.mouse.click(at.x, at.y);
    await expect(shown(page).getByRole('heading', { name: 'Alergeni', exact: true })).toBeVisible();
  });

  test('keeps the arrow keys working after a jump from the contents', async ({ page }) => {
    await openBook(page);
    await shown(page).getByRole('button', { name: 'Dolci & gelato', exact: true }).click();
    const at = await status(page).textContent();
    await page.keyboard.press('ArrowRight');
    await expect(status(page)).not.toHaveText(at);
  });

  test('prints every item once, with its price in lei', async ({ page }) => {
    await gotoMenu(page);
    await expect(book(page).locator('.dish')).toHaveCount(allItems(menu()).length);
    const margherita = book(page).locator('.dish', { hasText: 'Margherita' });
    await expect(margherita.locator('.dish-price')).toHaveText('48 lei');
    await expect(book(page)).toContainText('Unele produse pot fi congelate');
  });

  test('no page overflows its paper', async ({ page }) => {
    await gotoMenu(page);
    await expect(book(page).locator('.dish').first()).toBeAttached();
    expect(await overflowing(page)).toEqual([]);
  });

  test('says so plainly when the menu cannot load', async ({ page }) => {
    await page.route('**/data/menu.json', (r) => r.abort());
    await gotoMenu(page);
    const box = page.locator('#meniu');
    await expect(box).toContainText('Meniul nu s-a încărcat');
    await expect(box.locator('.menu-error a[data-whatsapp]')).toHaveAttribute('href', /wa\.me/);
  });
});

test.describe('menu book with reduced motion', () => {
  test.beforeEach(only('reduced-motion'));

  test('turns pages without the flip animation', async ({ page }) => {
    await openBook(page);
    await expect(status(page)).toHaveText(/^Paginile 1–2/);
    const durations = await book(page).locator('.leaf').evaluateAll((ls) =>
      [...new Set(ls.map((l) => getComputedStyle(l).transitionDuration))]);
    expect(durations).toEqual(['0s']);
  });
});

test.describe('menu book on mobile', () => {
  test.beforeEach(only('mobile'));

  test('shows one page at a time and turns with a tap or a swipe', async ({ page }) => {
    await openBook(page);
    await expect(shown(page)).toHaveCount(1);
    await expect(status(page)).toHaveText(/^Pagina 1 din \d+$/);
    for (const b of [next(page), prev(page)]) {
      expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(44);
    }
    await next(page).tap();
    await expect(status(page)).toHaveText(/^Pagina 2 din \d+$/);
    await book(page).evaluate((b) => b.scrollIntoView({ block: 'center', behavior: 'instant' })); // clear of the chat button; instant, because focus inside the page makes scrolling smooth and the box would be measured mid-scroll
    const box = await book(page).boundingBox();
    const y = box.y + box.height / 2;
    await page.mouse.move(box.x + box.width * 0.8, y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.2, y, { steps: 6 });
    await page.mouse.up();
    await expect(status(page)).toHaveText(/^Pagina 3 din \d+$/);
  });

  test('a short quick flick turns the page the way it was thrown', async ({ page }) => {
    await openBook(page);
    await next(page).tap();
    await next(page).tap();
    await expect(status(page)).toHaveText(/^Pagina 3 din \d+$/);
    await book(page).evaluate((b) => b.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const box = await book(page).boundingBox();
    const [x, y] = [box.x + box.width * 0.5, box.y + box.height / 2];
    // 30px thrown to the right: too short for a drag, but quick, so it goes back (a tap there would go forward).
    // Sent from inside the page: with separate mouse calls a busy computer stretches the throw past what counts as quick.
    await page.evaluate(([x, y]) => {
      const el = document.elementFromPoint(x, y);
      for (const [type, at] of [['pointerdown', x], ['pointerup', x + 30], ['click', x + 30]]) el.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: at, clientY: y }));
    }, [x, y]);
    await expect(status(page)).toHaveText(/^Pagina 2 din \d+$/);
  });

  test('looks like an open book: the page before peeks in at the left edge', async ({ page }) => {
    await gotoMenu(page);
    const stage = page.locator('#meniu [data-book-stage]');
    const gap = async () => (await book(page).boundingBox()).x - (await stage.boundingBox()).x;
    expect(await gap()).toBeLessThan(24); // closed: the cover sits in the middle
    await page.getByRole('button', { name: 'Deschide meniul' }).click();
    const left = book(page).locator('.leaf.is-left');
    await expect(left).toHaveCount(1);
    await expect.poll(gap).toBeGreaterThan(20);
    await expect.poll(async () => {
      const [l, b] = [await left.boundingBox(), await book(page).boundingBox()];
      return Math.round(l.x + l.width - b.x);
    }).toBeLessThanOrEqual(1); // it lies against the page, to its left
    expect(await left.evaluate((e) => getComputedStyle(e).visibility)).toBe('visible');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(await page.evaluate(() => innerWidth));
  });

  test('no page overflows its paper', async ({ page }) => {
    await page.goto('/meniu');
    await expect(book(page).locator('.dish').first()).toBeAttached();
    expect(await overflowing(page)).toEqual([]);
  });
});
