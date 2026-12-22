import { test, expect } from '@playwright/test';

// One page per link in the menu bar; the home page shows the film, the favourites, the menu and the photos before the booking, and the questions last.
const PAGES = {
  '/': "L'arte della pinsa",
  '/povestea': 'Un tavolo a Titulescu',
  '/meniu': 'Il menù',
  '/evenimente': 'Le serate',
  '/galerie': 'La galleria',
  '/contact': 'Vieni a trovarci',
};
const only = (name) => ({}, info) => test.skip(info.project.name !== name, `${name} only`);

test.describe('pages', () => {
  test.beforeEach(only('desktop'));

  test('the home page shows the menu and the photos before the booking, and the questions last', async ({ page }) => {
    await page.goto('/');
    expect(await page.locator('main > section, main > .pin-spacer > section').evaluateAll((s) => s.map((e) => e.id))).toEqual(['hero', 'preferate', 'meniu', 'galerie', 'cannoli', 'rezervare', 'intrebari']);
  });

  test('the menu bar leads to separate pages', async ({ page }) => {
    await page.goto('/');
    const paths = await page.locator('.nav-link').evaluateAll((as) => as.map((a) => new URL(a.href).pathname));
    expect(paths).toEqual(Object.keys(PAGES));
  });

  for (const [path, title] of Object.entries(PAGES)) {
    test(`${path} has one h1 and marks itself in the menu bar`, async ({ page }) => {
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(path);
      await expect(page.locator('h1')).toHaveCount(1);
      expect((await page.locator('h1').textContent()).replace(/\s+/g, ' ').trim()).toBe(title);
      const current = page.locator('.nav-link[aria-current="page"]');
      await expect(current).toHaveCount(1);
      expect(new URL(await current.evaluate((a) => a.href)).pathname).toBe(path);
      await expect(page.getByText('Dalla cucina')).toHaveCount(0);
      expect(errors).toEqual([]);
    });
  }

  test('every page ends with the cookie settings and, under them, the ANPC alternative dispute link', async ({ page }) => {
    for (const path of Object.keys(PAGES)) {
      await page.goto(path);
      const consent = await page.locator('footer [data-open-consent]').boundingBox();
      const sal = page.locator('footer a[href="https://reclamatiisal.anpc.ro/"]');
      await expect(sal).toBeVisible();
      expect((await sal.boundingBox()).y, path).toBeGreaterThan(consent.y);
      // the official ANPC pictogram is the link
      const logo = sal.locator('img');
      await expect(logo).toHaveAttribute('src', /sal-pictograma\.png$/);
      await expect(logo).toHaveAttribute('alt', /ANPC/);
      await logo.scrollIntoViewIfNeeded();
      await expect.poll(() => logo.evaluate((i) => i.complete && i.naturalWidth === 201), path).toBe(true); // it loads when it comes into view
    }
  });

  test('the reservation button on any page opens the planner on the home page', async ({ page }) => {
    await page.goto('/meniu');
    await page.locator('.nav-cta').click();
    await expect(page).toHaveURL(/\/#rezervare$/);
    await page.waitForSelector('.pin-spacer'); // the film above has taken its place
    await expect(page.locator('#rezervare')).toBeInViewport();
    await page.waitForTimeout(1500);
    expect(Math.abs(await page.locator('#rezervare').evaluate((e) => e.getBoundingClientRect().top))).toBeLessThan(120);
  });

  test('the gallery page lays the restaurant\'s own photographs out as small overlapping 3D prints', async ({ page }) => {
    await page.goto('/galerie');
    const cards = page.locator('#galerie .gallery-wall li');
    expect(await cards.count()).toBeGreaterThanOrEqual(8);
    await page.locator('#galerie .gallery-wall').scrollIntoViewIfNeeded();
    await page.waitForTimeout(900);
    const boxes = await cards.evaluateAll((li) => li.map((e) => e.getBoundingClientRect().toJSON()));
    for (const b of boxes) expect(b.width, 'small prints').toBeLessThan(270);
    const overlaps = boxes.filter((b, i) => i && Math.abs(b.y - boxes[i - 1].y) < b.height / 2 && b.x < boxes[i - 1].x + boxes[i - 1].width).length;
    expect(overlaps, 'neighbours in a row overlap').toBeGreaterThanOrEqual(4);
    expect(await cards.evaluateAll((li) => new Set(li.map((e) => getComputedStyle(e).transform)).size)).toBeGreaterThan(2); // not all turned alike
    const srcs = await cards.locator('img').evaluateAll((is) => is.map((i) => i.getAttribute('src')));
    expect(new Set(srcs).size).toBe(srcs.length);
    for (const img of await cards.locator('img').all()) {
      expect(await img.getAttribute('alt')).toBeTruthy();
      await img.scrollIntoViewIfNeeded();
      await expect.poll(() => img.evaluate((i) => i.complete && i.naturalWidth > 0)).toBe(true);
    }
    await expect(page.locator('#galerie figcaption')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(await page.evaluate(() => innerWidth));
  });

  test('the home page shows the photos as a small deck of overlapping cards and leads to the full gallery', async ({ page }) => {
    await page.goto('/');
    const s = page.locator('#galerie');
    await s.scrollIntoViewIfNeeded();
    const cards = s.locator('.gallery-deck li');
    expect(await cards.count()).toBeGreaterThanOrEqual(5);
    await expect.poll(() => s.locator('.gallery-deck').evaluate((d) => d.classList.contains('is-stacked'))).toBe(false); // dealt once in view
    await page.waitForTimeout(900);
    const boxes = await cards.evaluateAll((li) => li.map((e) => e.getBoundingClientRect().toJSON()));
    for (let i = 1; i < boxes.length; i++) expect(boxes[i].x, `card ${i} overlaps the one before`).toBeLessThan(boxes[i - 1].x + boxes[i - 1].width);
    expect(await cards.first().evaluate((e) => getComputedStyle(e).transform)).not.toBe('none'); // turned in 3D
    for (const img of await s.locator('.gallery-deck img').all()) {
      expect(await img.getAttribute('alt')).toBeTruthy();
      await expect.poll(() => img.evaluate((i) => i.complete && i.naturalWidth > 0)).toBe(true);
    }
    expect((await s.boundingBox()).height, 'less than a screen').toBeLessThan(900);
    await expect(s.getByRole('link', { name: 'Vezi toată galeria' })).toHaveAttribute('href', 'galerie');
  });

  test('no page carries the scrolling price band', async ({ page }) => {
    for (const path of ['/', '/povestea', '/meniu', '/evenimente', '/galerie', '/contact']) {
      await page.goto(path);
      await expect(page.locator('.ticker, [data-ticker]'), path).toHaveCount(0);
    }
  });

  test('the story line is short and falls into a faint reflection', async ({ page }) => {
    await page.goto('/povestea');
    const line = page.locator('#povestea .statement').first();
    const text = (await line.textContent()).trim();
    expect(text.length).toBeLessThan(80);
    const echo = page.locator('#povestea .statement-echo');
    await expect(echo).toHaveAttribute('aria-hidden', 'true');
    expect((await echo.textContent()).trim()).toBe(text);
    expect(await echo.evaluate((e) => getComputedStyle(e).transform)).toMatch(/matrix\(1, 0, 0, -1/); // mirrored
  });

  test('the story moments show the restaurant\'s own photos, two to four each, as small 3D prints', async ({ page }) => {
    await page.goto('/povestea');
    const moments = page.locator('#povestea .moment');
    await expect(moments).toHaveCount(2);
    for (const m of await moments.all()) {
      await m.scrollIntoViewIfNeeded();
      const imgs = m.locator('.gallery-deck img');
      expect(await imgs.count()).toBeGreaterThanOrEqual(2);
      expect(await imgs.count()).toBeLessThanOrEqual(4);
      for (const img of await imgs.all()) {
        expect(await img.getAttribute('src')).toContain('/galerie/deck/');
        expect(await img.getAttribute('alt')).toBeTruthy();
        await expect.poll(() => img.evaluate((i) => i.complete && i.naturalWidth > 0)).toBe(true);
      }
      expect((await imgs.first().boundingBox()).height, 'small prints').toBeLessThan(330);
    }
    const srcs = await page.locator('#povestea .moment img').evaluateAll((is) => is.map((i) => i.getAttribute('src')));
    expect(new Set(srcs).size).toBe(srcs.length); // no photo twice
  });

  test('the story collage shows the restaurant itself, not stills from the film', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'desktop only');
    await page.goto('/povestea');
    const srcs = await page.locator('.story-collage img').evaluateAll((els) => els.map((e) => e.getAttribute('src')));
    expect(srcs).toHaveLength(2);
    for (const src of srcs) expect(src).toMatch(/\/povestea\//);
    expect(srcs[0]).toMatch(/fatada/); // the shopfront
    expect(srcs[1]).toMatch(/interior/); // and the dining room
  });

  test('the sweets moment pairs a cannolo with the tiramisu, and the gallery has the new photos', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'desktop only');
    await page.goto('/povestea');
    const dolci = page.locator('.moment', { has: page.getByRole('heading', { name: 'I dolci' }) });
    expect(await dolci.locator('img').evaluateAll((els) => els.map((e) => e.getAttribute('src').split('/').pop()))).toEqual(['cannolo-fistic.webp', 'tiramisu.webp', 'baba.webp', 'millefoglie.webp']);
    await expect(dolci).toContainText('tiramisù');
    await expect(dolci).toContainText(/babà napoletan/i);
    await expect(dolci).toContainText('millefoglie');
    await page.goto('/galerie');
    const wall = await page.locator('.gallery-wall img').evaluateAll((els) => els.map((e) => e.getAttribute('src').split('/').pop()));
    expect(wall).not.toContain('crudo-hartie.webp'); // the diavola took that card
    for (const f of ['tiramisu.webp', 'baba.webp', 'millefoglie.webp', 'diavola.webp', 'mini-cannoli-tava.webp', 'mini-cannoli-cutie.webp']) expect(wall).toContain(f);
  });

  test('the award fact deals both diplomas, 2023 and 2024, as 3D cards the size of the dish cards', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'desktop only');
    await page.goto('/povestea');
    const fact = page.locator('.fact', { has: page.getByRole('heading', { name: 'Premiata' }) });
    const cards = fact.locator('.gallery-deck li');
    await expect(cards).toHaveCount(2);
    await expect(cards.nth(0).locator('img')).toHaveAttribute('src', /diploma-radar-2023/);
    await expect(cards.nth(1).locator('img')).toHaveAttribute('src', /diploma-radar-2024/);
    for (const img of await fact.locator('img').all()) await expect(img).toHaveAttribute('alt', /RADAR de Media/);
    await fact.scrollIntoViewIfNeeded();
    await expect.poll(() => fact.locator('img').evaluateAll((els) => els.every((i) => i.complete && i.naturalWidth > 0))).toBe(true);
    const dish = await page.locator('.moment .gallery-deck li').first().evaluate((li) => [li.offsetWidth, li.offsetHeight]);
    const [wide, tall] = await cards.evaluateAll((els) => els.map((li) => [li.offsetWidth, li.offsetHeight]));
    expect(Math.abs(tall[0] - dish[0])).toBeLessThanOrEqual(1); // the 2024 sheet stands like a dish card
    expect(Math.abs(wide[0] - dish[1])).toBeLessThanOrEqual(1); // the 2023 sheet lies on its side, as long as a dish card is tall
    // nothing of either diploma is cropped: each card keeps its picture's own proportions
    for (const r of await fact.locator('img').evaluateAll((els) => els.map((i) => (i.offsetWidth / i.offsetHeight) / (i.naturalWidth / i.naturalHeight)))) expect(Math.abs(r - 1)).toBeLessThan(0.02);
    expect(await cards.first().evaluate((li) => getComputedStyle(li.parentElement).perspective)).not.toBe('none');
  });
});

test('every story print stays inside the screen', async ({ page }) => {
  await page.goto('/povestea');
  for (const deck of await page.locator('#povestea .gallery-deck').all()) {
    await deck.scrollIntoViewIfNeeded();
    const right = await deck.locator('img').evaluateAll((els) => Math.max(...els.map((e) => e.getBoundingClientRect().right)));
    expect(right).toBeLessThanOrEqual(await page.evaluate(() => innerWidth));
  }
});
