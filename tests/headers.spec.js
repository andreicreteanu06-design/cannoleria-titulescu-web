import { test, expect } from '@playwright/test';

// The security headers in _headers, met in a real browser. scripts/serve.mjs sends them as Cloudflare Pages does.
const PAGES = ['/', '/povestea', '/meniu', '/evenimente', '/galerie', '/contact', '/politica-de-cookies', '/politica-de-confidentialitate', '/informatii-juridice', '/nu-exista'];

test.describe('security headers', () => {
  test.beforeEach(async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'desktop only');
    await page.route('https://script.google.com/**', (r) => r.fulfill({ json: { ok: false, error: 'test' } }));
    await page.addInitScript(() => { window.__blocked = []; addEventListener('securitypolicyviolation', (e) => window.__blocked.push(`${e.violatedDirective}: ${e.blockedURI} ${e.sample}`)); });
  });

  test('every page says what may run on it and that no one may frame it', async ({ request }) => {
    for (const path of PAGES) {
      const h = (await request.get(path)).headers();
      const csp = h['content-security-policy'] ?? '';
      expect(csp, path).toContain("default-src 'self'");
      expect(csp.match(/script-src [^;]*/)?.[0], path).not.toMatch(/unsafe|\*|https:/);
      for (const part of ["object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'"]) expect(csp, path).toContain(part);
      expect(h['strict-transport-security'], path).toMatch(/max-age=\d{7,}/);
      expect(h['x-content-type-options'], path).toBe('nosniff');
      expect(h['x-frame-options'], path).toBe('DENY');
    }
  });

  test('the site itself never trips over its own policy', async ({ page }) => {
    for (const path of PAGES) {
      await page.goto(path);
      await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += innerHeight * 2) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); } });
      expect(await page.evaluate(() => window.__blocked), path).toEqual([]);
    }
    await page.goto('/contact');
    const answer = await page.evaluate(async (url) => (await fetch(url, { method: 'POST', body: '{}' })).json(), await page.locator('[data-contact-form]').getAttribute('data-booking-url'));
    expect(answer.error, 'the forms may still reach the booking script').toBe('test');
  });

  test('a script smuggled into a page does not run and nothing can be sent elsewhere', async ({ page }) => {
    await page.goto('/contact');
    await page.evaluate(async () => {
      const box = document.createElement('div');
      box.innerHTML = '<img src="/nu-exista.png" onerror="window.__ran = 1"><a id="bad" href="javascript:window.__ran = 2">x</a>';
      document.body.append(box);
      const s = document.createElement('script');
      s.textContent = 'window.__ran = 3';
      document.body.append(s);
      box.querySelector('#bad').click();
      await fetch('https://example.com/furt').then(() => { window.__ran = 4; }, () => {});
      await new Promise((r) => setTimeout(r, 500));
    });
    expect(await page.evaluate(() => window.__ran)).toBeUndefined();
    expect((await page.evaluate(() => window.__blocked)).length).toBeGreaterThanOrEqual(4);
  });

  test('what a guest types into the assistant is shown, never run', async ({ page }) => {
    await page.goto('/contact');
    await page.locator('.assist-toggle').click();
    for (const q of ['<img src=x onerror="window.__ran=1">', 'aveti <script>window.__ran=1</script>?', '"><svg onload=window.__ran=1>', "' OR 1=1; DROP TABLE rezervari;--"]) {
      await page.locator('#assist-q').fill(q);
      await page.locator('.assist-send').click();
      await expect(page.locator('.assist-log .assist-q').last()).toHaveText(q);
    }
    expect(await page.locator('.assist-log').evaluate((l) => l.querySelectorAll('script, img, svg:not(.wa-icon)').length)).toBe(0);
    expect(await page.evaluate(() => [window.__ran, window.__blocked])).toEqual([undefined, []]);
  });
});
