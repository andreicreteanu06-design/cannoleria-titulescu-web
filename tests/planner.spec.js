import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

// The table planner on the home page: guests, a month, the day's hours on its right (as on Calendly), then a name and an email.
// The form goes to the restaurant's Google Apps Script web app, which writes the Sheet and emails the confirmation.
const WA = /^https:\/\/wa\.me\/40773957224\?text=/;
const BOOKING = 'https://script.google.com/macros/s/TEST/exec';
const GREEN = 'rgb(37, 211, 102)'; // #25D366
const only = (name) => ({}, info) => test.skip(info.project.name !== name, `${name} only`);
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const CLOSED_DAYS = readFileSync('js/config.js', 'utf8').match(/CLOSED_DAYS = (\[[^\]]*\])/)[1].match(/\d{4}-\d{2}-\d{2}/g);
function nextDay(weekday) { // 0 Sunday .. 6 Saturday, always in the future, never a closed day
  const d = new Date();
  d.setDate(d.getDate() + 1);
  while (d.getDay() !== weekday || CLOSED_DAYS.includes(ymd(d))) d.setDate(d.getDate() + 1);
  return ymd(d);
}
// Every link opened in a new tab is captured instead of leaving the test page.
async function stubOpen(page) {
  await page.addInitScript(() => { window.__opened = []; window.open = (u) => { window.__opened.push(String(u)); return null; }; });
}
const opened = (page) => page.evaluate(() => window.__opened);
// Answers like the Apps Script web app and keeps what the page sent.
async function stubBooking(page, reply = { ok: true, status: 'confirmed' }, httpStatus = 200) {
  const sent = [];
  await page.route(BOOKING, async (route) => {
    sent.push(JSON.parse(route.request().postData()));
    await route.fulfill({ status: httpStatus, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify(reply) });
  });
  return sent;
}
async function openPlanner(page, url = BOOKING) {
  await page.goto('/#rezervare'); // the calendar is built when it is near
  const s = page.locator('#rezervare');
  await s.locator('[data-planner]').evaluate((el, u) => { el.dataset.bookingUrl = u; }, url);
  return s;
}
async function pickDay(s, date) {
  for (const dir of ['Luna următoare', 'Luna anterioară']) { // the date may sit in a later or an earlier month than the one shown
    for (let i = 0; i < 3 && !(await s.locator(`[data-date="${date}"]`).count()); i++) {
      const nav = s.getByRole('button', { name: dir });
      if (await nav.isDisabled()) break;
      await nav.click();
    }
  }
  await s.locator(`[data-date="${date}"]`).click();
}
async function toDetails(s, { guests = '4 persoane', day = nextDay(1), time = '19:30' } = {}) {
  await s.getByRole('button', { name: guests }).click();
  await pickDay(s, day);
  await s.locator(`[data-slot="${time}"]`).click();
  await s.getByRole('button', { name: 'Continuă' }).click();
}

test('the calendar and the favourites are built when they come near, in the room kept for them', async ({ page }, info) => {
  test.skip(info.project.name === 'reduced-motion', 'the same on both screens');
  await page.clock.setFixedTime(new Date('2027-01-12T09:00:00')); // a weekday morning: later in the day fewer hours are left and the list is shorter
  await page.goto('/', { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  await expect(page.locator('.cal-day')).toHaveCount(0);
  await expect(page.locator('[data-fav]')).toHaveCount(0);
  const tall = (sel) => page.locator(sel).evaluate((e) => e.offsetHeight);
  const [planner, favs] = [await tall('.planner'), await tall('#preferate')];
  await page.locator('#preferate').scrollIntoViewIfNeeded();
  await expect(page.locator('[data-fav]')).toHaveCount(5);
  await page.locator('#rezervare').scrollIntoViewIfNeeded();
  await expect(page.locator('.cal-day').first()).toBeVisible();
  expect(Math.abs(await tall('#preferate') - favs)).toBeLessThan(2);
  expect(Math.abs(await tall('.planner') - planner)).toBeLessThan(60); // a month has four to six rows
});

test.describe('planner', () => {
  test.beforeEach(only('desktop'));
  // A test never books for real: the live web app writes the restaurant's Sheet and emails the guest.
  test.beforeEach(({ page }) => page.route('https://script.google.com/**', (r) => r.abort()));

  test('the home page sends bookings to the restaurant\'s Apps Script web app', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-planner]')).toHaveAttribute('data-booking-url', /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/);
  });

  test('lays out like Calendly: the details, the month, and the day\'s hours on its right', async ({ page }) => {
    for (const width of [1440, 640]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      const s = page.locator('#rezervare');
      await s.scrollIntoViewIfNeeded();
      await expect(s.locator('.cal-day').first()).toBeVisible();
      // both at once: the page above is still filling itself, and may move them between two questions
      const [cal, hours] = await s.evaluate((e) => ['.planner-cal', '.planner-slots'].map((q) => { const { x, y, width } = e.querySelector(q).getBoundingClientRect(); return { x, y, width }; }));
      expect(hours.x, `${width}px`).toBeGreaterThanOrEqual(cal.x + cal.width - 1);
      expect(Math.abs(hours.y - cal.y), `${width}px`).toBeLessThan(2);
      const days = await s.locator('.cal-day:not(:disabled)').first().boundingBox();
      expect(days.width, `${width}px: days stay tappable`).toBeGreaterThanOrEqual(40);
      if (width >= 1024) {
        const side = await s.locator('.planner-side').boundingBox();
        expect(side.x + side.width).toBeLessThanOrEqual(cal.x);
      }
    }
  });

  test('books a table online: the Sheet gets the request and the guest can add it to a calendar', async ({ page }) => {
    await stubOpen(page);
    const sent = await stubBooking(page);
    const s = await openPlanner(page);
    const today = new Date();
    if (today.getDate() > 1) {
      const y = new Date(today); y.setDate(today.getDate() - 1);
      await expect(s.locator(`[data-date="${ymd(y)}"]`)).toBeDisabled();
    }
    await pickDay(s, nextDay(6));
    await expect(s.locator('[data-slot]').first()).toHaveText('12:30');
    await toDetails(s);

    const book = s.getByRole('button', { name: 'Rezervă masa' });
    await book.click();
    await expect(s.getByLabel('Nume')).toHaveAttribute('aria-invalid', 'true');
    await expect(s.getByLabel('Email')).toHaveAttribute('aria-invalid', 'true');
    await s.getByLabel('Nume').fill('Ioana Popescu');
    await s.getByLabel('Email').fill('ioana.popescu');
    await book.click();
    await expect(s.getByLabel('Email')).toHaveAttribute('aria-invalid', 'true');
    await expect(s.getByLabel('Nume')).toHaveAttribute('aria-invalid', 'false');
    expect(sent).toEqual([]);

    await s.getByLabel('Email').fill('ioana@example.com');
    await s.getByLabel(/Telefon/).fill('0722 000 000');
    // one-tap answers, so nobody has to type: one occasion, any of the notes, tapped twice to undo
    const occasion = s.getByRole('group', { name: 'Ocazia' });
    await occasion.getByRole('button', { name: 'Cină' }).click();
    await occasion.getByRole('button', { name: 'Aniversare' }).click();
    await expect(occasion.getByRole('button', { name: 'Cină' })).toHaveAttribute('aria-pressed', 'false');
    const know = s.getByRole('group', { name: 'De știut' });
    await know.getByRole('button', { name: 'Vin cu copii' }).click();
    await know.getByRole('button', { name: 'Cineva are o alergie' }).click();
    await expect(s.getByText('ești de acord să folosim informația')).toBeVisible(); // an allergy is health data: the form says so where it is given
    await know.getByRole('button', { name: 'Vin cu copii' }).click();
    await s.getByLabel(/Ceva ce trebuie să știm/).fill('Tort adus de noi');
    await book.click();

    const done = s.locator('[role="status"]');
    await expect(done).toContainText('Masa e rezervată');
    await expect(done).toContainText('ioana@example.com');
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({
      date: nextDay(1), time: '19:30', people: 4, name: 'Ioana Popescu', email: 'ioana@example.com', phone: '0722 000 000',
      occasion: 'Aniversare', extras: ['Cineva are o alergie'], note: 'Tort adus de noi', lang: 'ro', website: '',
    });
    expect(await opened(page)).toEqual([]);

    const day = nextDay(1).replaceAll('-', '');
    const google = new URL(await done.getByRole('link', { name: 'Google Calendar' }).getAttribute('href'));
    expect(google.origin + google.pathname).toBe('https://calendar.google.com/calendar/render');
    expect(google.searchParams.get('dates')).toBe(`${day}T193000/${day}T210000`);
    expect(google.searchParams.get('ctz')).toBe('Europe/Bucharest');
    expect(google.searchParams.get('location')).toContain('Titulescu 92');
    const ics = done.getByRole('link', { name: /Apple|Outlook/ });
    await expect(ics).toHaveAttribute('download', 'cannoleria-titulescu.ics');
    const file = decodeURIComponent((await ics.getAttribute('href')).split(',')[1]);
    expect(file).toContain(`DTSTART;TZID=Europe/Bucharest:${day}T193000`);
    expect(file).toContain(`DTEND;TZID=Europe/Bucharest:${day}T210000`);
    expect(file).toMatch(/LOCATION:.*Titulescu 92/);
  });

  test('says so plainly when the booking does not go through, and keeps what was typed', async ({ page }) => {
    const sent = await stubBooking(page, { ok: false }, 500);
    const s = await openPlanner(page);
    await toDetails(s);
    await s.getByLabel('Nume').fill('Ioana Popescu');
    await s.getByLabel('Email').fill('ioana@example.com');
    await s.getByRole('button', { name: 'Rezervă masa' }).click();
    await expect(s.locator('[role="alert"]')).toContainText('Nu am putut trimite rezervarea');
    expect(sent).toHaveLength(1);
    await expect(s.getByLabel('Nume')).toHaveValue('Ioana Popescu');
    await expect(page.locator('body')).not.toContainText('Masa e rezervată');
  });

  test('before the booking address is set, nothing leaves the page and WhatsApp is offered', async ({ page }) => {
    const requests = [];
    page.on('request', (r) => { if (/script\.google/.test(r.url())) requests.push(r.url()); });
    const s = await openPlanner(page, '');
    await toDetails(s);
    await s.getByLabel('Nume').fill('Ioana Popescu');
    await s.getByLabel('Email').fill('ioana@example.com');
    await s.getByRole('button', { name: 'Rezervă masa' }).click();
    await expect(s.locator('[role="alert"]')).toContainText('WhatsApp');
    expect(requests).toEqual([]);
    await expect(page.locator('body')).not.toContainText('Masa e rezervată');
  });

  test('a group of more than eight is a request the restaurant answers, not a booked table', async ({ page }) => {
    const sent = await stubBooking(page, { ok: true, status: 'group' });
    const s = await openPlanner(page);
    await toDetails(s, { guests: '8+ persoane' });
    await s.getByLabel('Nume').fill('Ioana Popescu');
    await s.getByLabel('Email').fill('ioana@example.com');
    await s.getByRole('button', { name: 'Rezervă masa' }).click();
    await expect(s.locator('[role="status"]')).toContainText('Te contactăm');
    expect(sent[0].people).toBe('more');
    await expect(page.locator('body')).not.toContainText('Masa e rezervată');
  });

  test('"contact us directly" opens WhatsApp, in its own green, with the request written out', async ({ page }) => {
    await stubOpen(page);
    const s = await openPlanner(page);
    await toDetails(s);
    await s.getByLabel('Nume').fill('Ioana Popescu');
    const direct = s.getByRole('button', { name: 'Contactează-ne direct' });
    expect(await direct.evaluate((b) => getComputedStyle(b).backgroundColor)).toBe(GREEN);
    await expect(direct.locator('svg')).toHaveCount(1);
    await direct.click();
    const [url] = await opened(page);
    expect(url).toMatch(WA);
    const text = decodeURIComponent(url.split('text=')[1]);
    for (const part of ['Ioana Popescu', '4 persoane', '19:30']) expect(text).toContain(part);
  });
});
