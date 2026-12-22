import { test, expect } from '@playwright/test';

const only = (name) => ({}, info) => test.skip(info.project.name !== name, `${name} only`);

test.describe('open now', () => {
  test.beforeEach(only('desktop'));

  test('reads the published hours in Bucharest time', async ({ page }) => {
    await page.goto('/');
    const got = await page.evaluate(async () => {
      const { openStatus } = await import('/js/open-now.js');
      // winter: Bucharest is UTC+2
      return ['2026-12-21T10:00:00Z', '2026-12-21T07:00:00Z', '2026-12-19T09:00:00Z', '2026-12-27T20:30:00Z', '2026-12-18T19:59:00Z', '2026-12-18T20:00:00Z']
        .map((iso) => openStatus(new Date(iso)));
    });
    expect(got).toEqual([
      { open: true, until: '22:00' }, // Monday 12:00
      { open: false, day: 'today', at: '10:30' }, // Monday 09:00
      { open: false, day: 'today', at: '12:30' }, // Saturday 11:00
      { open: false, day: 'tomorrow', at: '10:30' }, // Sunday 22:30
      { open: true, until: '22:00' }, // Friday 21:59
      { open: false, day: 'tomorrow', at: '12:30' }, // Friday 22:00, Saturday opens later
    ]);
  });

  test('knows the days Google Maps lists as closed', async ({ page }) => {
    await page.goto('/contact');
    const got = await page.evaluate(async () => {
      const { openStatus } = await import('/js/open-now.js');
      return ['2026-12-25T10:00:00Z', '2026-12-24T21:00:00Z'].map((iso) => openStatus(new Date(iso)));
    });
    expect(got).toEqual([
      { open: false, day: 'later', at: '12:30', date: '2026-12-27' }, // Christmas: closed until Sunday
      { open: false, day: 'later', at: '12:30', date: '2026-12-27' }, // Christmas Eve after closing
    ]);
    await page.clock.setFixedTime(new Date('2026-12-25T10:00:00Z'));
    await page.reload();
    await expect(page.locator('#contact [data-open-now]')).toHaveText('Închis acum. Deschidem duminică la 12:30.');
  });

  test('the reservation calendar will not take a closed day', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-20T08:00:00Z'));
    await page.goto('/#rezervare');
    for (const d of ['2026-12-25', '2026-12-26']) await expect(page.locator(`#rezervare [data-date="${d}"]`)).toBeDisabled();
    await expect(page.locator('#rezervare [data-date="2026-12-27"]')).toBeEnabled();
  });

  test('says it next to the hours in the contact section', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-21T10:00:00Z'));
    await page.goto('/contact');
    await expect(page.locator('#contact [data-open-now]')).toHaveText('Deschis acum, până la 22:00');
  });
});
