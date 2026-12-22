import { test, expect } from '@playwright/test';

const only = (name) => ({}, info) => test.skip(info.project.name !== name, `${name} only`);
const TEST_URL = 'https://script.google.com/macros/s/TEST/exec';

// The small form on the contact page writes to the same Google Sheet as the bookings, on its own tab.
test.describe('contact form', () => {
  test.beforeEach(only('desktop'));
  test.beforeEach(async ({ page }) => { await page.route('https://script.google.com/**', (r) => r.abort()); });

  async function open(page) {
    await page.goto('/contact');
    const form = page.locator('[data-contact-form]');
    await form.scrollIntoViewIfNeeded();
    await form.evaluate((f, url) => { f.dataset.bookingUrl = url; }, TEST_URL);
    return form;
  }

  test('sits to the right of the address and hours, and posts to the same sheet as the bookings', async ({ page }) => {
    await page.goto('/');
    const booking = await page.locator('[data-planner]').getAttribute('data-booking-url');
    await page.goto('/contact');
    const form = page.locator('[data-contact-form]');
    expect(await form.getAttribute('data-booking-url')).toBe(booking);
    const f = await form.boundingBox();
    const address = await page.locator('#contact .footer-col').first().boundingBox();
    expect(f.x).toBeGreaterThan(address.x + address.width);
    expect(f.y).toBeLessThan(address.y + address.height);
  });

  test('asks for the message, name and email before anything leaves the page', async ({ page }) => {
    const sent = [];
    page.on('request', (r) => { if (r.url().includes('script.google.com')) sent.push(r.url()); });
    const form = await open(page);
    await form.getByRole('button', { name: 'Trimite mesajul' }).click();
    await expect(form.getByLabel('Mesajul tău')).toHaveAttribute('aria-invalid', 'true');
    await expect(form.getByLabel('Nume')).toHaveAttribute('aria-invalid', 'true');
    await expect(form.getByLabel('Email')).toHaveAttribute('aria-invalid', 'true');
    expect(sent).toEqual([]);
  });

  test('sends the answers and says the message arrived', async ({ page }) => {
    const form = await open(page);
    let body;
    await page.route(TEST_URL, async (r) => { body = JSON.parse(r.request().postData()); await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"ok":true}' }); });
    await form.getByText('O tavă de mini cannoli').click();
    await form.getByLabel('Mesajul tău').fill('Vreau o tavă de 20 pentru sâmbătă.');
    await form.getByLabel('Nume').fill('Ioana Popescu');
    await form.getByLabel('Email').fill('ioana@example.com');
    await form.getByText('De la un prieten').click();
    await form.getByRole('button', { name: 'Trimite mesajul' }).click();
    await expect(page.locator('#contact [role="status"]')).toContainText('ioana@example.com');
    expect(body).toEqual({ kind: 'message', topic: 'O tavă de mini cannoli', message: 'Vreau o tavă de 20 pentru sâmbătă.', name: 'Ioana Popescu', email: 'ioana@example.com', source: 'De la un prieten', lang: 'ro', website: '' });
  });

  test('says so when the message could not be sent', async ({ page }) => {
    const form = await open(page);
    await form.getByLabel('Mesajul tău').fill('Salut');
    await form.getByLabel('Nume').fill('Ioana');
    await form.getByLabel('Email').fill('ioana@example.com');
    await form.getByRole('button', { name: 'Trimite mesajul' }).click();
    await expect(form.locator('[role="alert"]')).toContainText('WhatsApp');
  });
});
