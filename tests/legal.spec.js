import { test, expect } from '@playwright/test';

const LEGAL_PAGES = [
  'informatii-juridice.html',
  'politica-de-cookies.html',
  'termeni-si-conditii.html',
  'politica-de-rezervari.html',
  'accesibilitate.html',
];

const FORBIDDEN_TRACKERS = [
  'google-analytics.com',
  'googletagmanager.com',
  'connect.facebook.net',
  'clarity.ms',
  'google.com/maps',
];

const only = (name) => ({}, info) => test.skip(info.project.name !== name, `${name} only`);

test.describe('legal documents', () => {
  // The owner took the privacy policy off for now; it waits in docs/ and nothing on the site may link to it.
  test('the withdrawn privacy policy is neither served nor linked', async ({ request }) => {
    expect((await request.get('/politica-de-confidentialitate.html')).status()).toBe(404);
    for (const f of ['index.html', 'meniu.html', 'contact.html', ...LEGAL_PAGES]) expect(await (await request.get(`/${f}`)).text(), f).not.toContain('politica-de-confidentialitate');
  });

  for (const file of LEGAL_PAGES) {
    test(`${file} loads cleanly, has valid internal links, no SOL/ODR, no trackers, no overflow`, async ({ page }, info) => {
      const consoleErrors = [];
      const pageErrors = [];
      const trackerHits = [];

      page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
      page.on('pageerror', (err) => pageErrors.push(String(err)));
      page.on('request', (req) => {
        const url = req.url();
        if (FORBIDDEN_TRACKERS.some((t) => url.includes(t))) trackerHits.push(url);
      });

      const res = await page.goto(`/${file}`);
      expect(res.status()).toBe(200);
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
      await expect(page.locator('h1')).toBeVisible();
      await expect(page.locator('.legal-meta')).toContainText(/2[02] decembrie 2026/);

      // No obsolete SOL/ODR links or Directive 2000/13/CE references.
      const html = await page.content();
      expect(html).not.toMatch(/ec\.europa\.eu\/consumers\/odr/i);
      expect(html).not.toMatch(/2000\/13\/CE/i);

      // No horizontal overflow on desktop or mobile.
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `horizontal overflow on ${info.project.name}`).toBeLessThanOrEqual(1);

      // All same-page hash links point to existing IDs.
      const brokenHashes = await page.evaluate(() => {
        const missing = [];
        for (const a of document.querySelectorAll('a[href^="#"]')) {
          const id = a.getAttribute('href').slice(1);
          if (id && !document.getElementById(id)) missing.push(id);
        }
        return missing;
      });
      expect(brokenHashes).toEqual([]);

      // All relative internal .html links resolve cleanly.
      const internalLinks = await page.evaluate(() => {
        return [...new Set([...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href'))
          .filter((h) => h && !h.startsWith('http') && !h.startsWith('mailto:') && !h.startsWith('tel:') && !h.startsWith('?') && !h.startsWith('#')))];
      });
      for (const href of internalLinks) {
        const target = href.split('#')[0];
        if (!target) continue;
        const r = await page.request.get(`/${target}`);
        expect(r.status(), `broken link ${href} on ${file}`).toBe(200);
      }

      expect(trackerHits).toEqual([]);
      expect(pageErrors).toEqual([]);
      expect(consoleErrors).toEqual([]);
    });
  }

  test('RO/EN/IT switching leaves zero missing translations on all 6 legal pages', async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop', 'desktop only');
    test.slow(); // twelve pages in one test
    for (const lang of ['en', 'it']) {
      for (const file of LEGAL_PAGES) {
        await page.goto(`/${file}`);
        // Click the language switcher so query params work identically with or without cleanUrls.
        const choice = page.getByRole('banner').locator(`[data-lang-list] a[hreflang="${lang}"]`);
        await expect(async () => { await page.getByRole('banner').locator('[data-lang-btn]').click(); await expect(choice).toBeVisible({ timeout: 500 }); }).toPass(); // the button answers once its script is in
        await choice.click();
        await expect(page.locator('html')).toHaveAttribute('lang', lang);
        await expect(page.locator('[data-lang-note]')).toBeVisible();
        await expect(page.locator('.legal-doc')).toHaveAttribute('lang', lang);
        await expect(page.locator('.legal-doc')).toHaveAttribute('translate', 'no');
        const missing = await page.evaluate(() => [...window.__i18nMissing]);
        expect(missing, `missing ${lang} keys on ${file}`).toEqual([]);
      }
    }
  });

  test('each legal document is translated in full, with the same sections, numbers and open gaps as the Romanian text', async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop', 'desktop only');
    test.slow(); // twelve pages in one test
    const shape = () => {
      const doc = document.querySelector('.legal-doc');
      const text = doc.textContent;
      return {
        ids: [...doc.querySelectorAll('[id]')].map((e) => e.id),
        hrefs: [...doc.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')),
        gaps: [...doc.querySelectorAll('[data-placeholder]')].map((e) => e.dataset.placeholder),
        numbers: (text.match(/\d+/g) || []).sort(),
        words: text.split(/\s+/).length,
        text,
      };
    };
    for (const file of LEGAL_PAGES) {
      await page.goto(`/${file}`);
      const ro = await page.evaluate(shape);
      for (const lang of ['en', 'it']) {
        await page.goto(`/${file}`);
        const choice = page.getByRole('banner').locator(`[data-lang-list] a[hreflang="${lang}"]`);
        await expect(async () => { await page.getByRole('banner').locator('[data-lang-btn]').click(); await expect(choice).toBeVisible({ timeout: 500 }); }).toPass(); // the button answers once its script is in
        await choice.click();
        await expect(page.locator('.legal-doc')).toHaveAttribute('lang', lang);
        const tr = await page.evaluate(shape);
        expect(tr.ids, `${file} ${lang} ids`).toEqual(ro.ids);
        expect(tr.hrefs, `${file} ${lang} links`).toEqual(ro.hrefs);
        expect(tr.gaps, `${file} ${lang} open gaps`).toEqual(ro.gaps);
        expect(tr.numbers, `${file} ${lang} numbers`).toEqual(ro.numbers);
        expect(tr.words / ro.words, `${file} ${lang} length`).toBeGreaterThan(0.75);
        for (const ro_word of [' și ', ' în ', ' pentru ', ' datele ']) expect(tr.text, `${file} ${lang} still Romanian`).not.toContain(ro_word);
        expect(tr.text).not.toMatch(/[!—]/);
      }
    }
  });

  // The policies must describe the site as it is: bookings confirm themselves and are kept in Google Sheets.
  test('the policies say what the forms do with the data', async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop', 'desktop only');
    const text = async (file) => { await page.goto(`/${file}`); return (await page.locator('.legal-doc').textContent()).replace(/\s+/g, ' '); };
    const booking = await text('politica-de-rezervari.html');
    for (const fact of ['confirmarea este automată', 'Masa e rezervată', 'cel mult 8 persoane', '60 de zile']) expect(booking).toContain(fact);
    expect(booking + await text('termeni-si-conditii.html')).not.toMatch(/Nu există confirmare automată|confirmarea manuală|pregătește un mesaj în WhatsApp/);
  });

  test('keyboard accessibility: skip link, cookie preferences dialog, Escape close, mobile touch targets', async ({ page }, info) => {
    await page.goto('/politica-de-cookies.html');

    // Skip link moves focus cleanly when activated.
    await page.keyboard.press('Tab');
    await expect(page.locator('.skip-link')).toBeFocused();

    // Cookie preferences dialog opens and closes via Escape.
    const openBtn = page.locator('button[data-open-consent]').first();
    await openBtn.click();
    const dialog = page.locator('[data-consent-dialog]');
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('input[data-consent-cat="necessary"]')).toBeDisabled();
    await expect(dialog.locator('input[data-consent-cat="necessary"]')).toBeChecked();
    await expect(dialog.locator('input[data-consent-cat="analytics"]')).not.toBeChecked();
    await expect(dialog.locator('input[data-consent-cat="marketing"]')).not.toBeChecked();
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();

    if (info.project.name === 'mobile') {
      for (const sel of ['.menu-toggle', '[data-lang-btn]', 'button[data-open-consent]']) {
        const box = await page.locator(sel).first().boundingBox();
        expect(Math.min(box.width, box.height), `${sel} touch target`).toBeGreaterThanOrEqual(44);
      }
    }
  });
});

test.describe('prepared consent and integration modules (disabled by default)', () => {
  test.beforeEach(only('desktop'));

  test('all optional services stay disabled in config and modules respect consent signals', async ({ page }) => {
    await page.goto('/politica-de-cookies.html');

    const result = await page.evaluate(async () => {
      const { CONSENT_SERVICES } = await import('/js/config.js');
      const { createConsentManager } = await import('/js/consent.js');
      const {
        initGoogleConsentModeV2,
        initClarityConsentApiV2,
        initGoogleMapsFacade,
        initGA4,
        initMetaPixel,
        initClarity,
      } = await import('/js/integrations.js');

      localStorage.removeItem('cannoleria_consent_v1');
      const allDisabled = Object.values(CONSENT_SERVICES).every((s) => s.enabled === false);

      const cm = createConsentManager();
      const gaRes = initGA4(cm, CONSENT_SERVICES.ga4);
      const pxRes = initMetaPixel(cm, CONSENT_SERVICES.metaPixel);
      const clRes = initClarity(cm, CONSENT_SERVICES.clarity);

      const stopGcm = initGoogleConsentModeV2(cm);
      const stopCl = initClarityConsentApiV2(cm);

      const defaultGtag = window.dataLayer.map((x) => Array.from(x));
      const defaultClarity = window.clarity.q.map((x) => Array.from(x));

      // Test Google Maps facade without external network calls by using about:blank.
      const mapHost = document.createElement('div');
      mapHost.dataset.consentSrc = 'about:blank';
      mapHost.dataset.mapTitle = 'Test map';
      document.body.append(mapHost);
      const maps = initGoogleMapsFacade(mapHost, cm);

      const hasFacadeInitially = Boolean(mapHost.querySelector('[data-map-facade]'));
      const hasIframeInitially = Boolean(mapHost.querySelector('iframe'));

      // Grant preferences + analytics + marketing via manager
      cm.acceptAll();
      const hasIframeAfterAccept = Boolean(mapHost.querySelector('iframe'));
      const updateGtagAfterAccept = window.dataLayer.map((x) => Array.from(x)).at(-1);
      const updateClarityAfterAccept = window.clarity.q.map((x) => Array.from(x)).at(-1);

      // Revoke removes iframe and reverts signals to denied
      cm.revoke();
      const hasIframeAfterRevoke = Boolean(mapHost.querySelector('iframe'));
      const hasFacadeAfterRevoke = Boolean(mapHost.querySelector('[data-map-facade]'));
      const updateGtagAfterRevoke = window.dataLayer.map((x) => Array.from(x)).at(-1);
      const updateClarityAfterRevoke = window.clarity.q.map((x) => Array.from(x)).at(-1);

      maps.stop();
      stopGcm();
      stopCl();
      mapHost.remove();
      cm.destroy();

      return {
        allDisabled,
        gaActive: gaRes.active,
        pxActive: pxRes.active,
        clActive: clRes.active,
        defaultGtag,
        defaultClarity,
        hasFacadeInitially,
        hasIframeInitially,
        hasIframeAfterAccept,
        updateGtagAfterAccept,
        updateClarityAfterAccept,
        hasIframeAfterRevoke,
        hasFacadeAfterRevoke,
        updateGtagAfterRevoke,
        updateClarityAfterRevoke,
      };
    });

    expect(result.allDisabled).toBe(true);
    expect(result.gaActive).toBe(false);
    expect(result.pxActive).toBe(false);
    expect(result.clActive).toBe(false);

    // Google Consent Mode v2 default denied, update granted, revoke denied
    expect(result.defaultGtag[0][0]).toBe('consent');
    expect(result.defaultGtag[0][1]).toBe('default');
    expect(result.defaultGtag[0][2].analytics_storage).toBe('denied');
    expect(result.defaultGtag[0][2].ad_storage).toBe('denied');
    expect(result.defaultGtag[0][2].ad_user_data).toBe('denied');
    expect(result.defaultGtag[0][2].ad_personalization).toBe('denied');
    expect(result.updateGtagAfterAccept[2].analytics_storage).toBe('granted');
    expect(result.updateGtagAfterAccept[2].ad_personalization).toBe('granted');
    expect(result.updateGtagAfterRevoke[2].analytics_storage).toBe('denied');
    expect(result.updateGtagAfterRevoke[2].ad_storage).toBe('denied');

    // Clarity Consent API v2
    expect(result.defaultClarity[0][0]).toBe('consentv2');
    expect(result.defaultClarity[0][1].analytics_Storage).toBe('denied');
    expect(result.defaultClarity[0][1].ad_Storage).toBe('denied');
    expect(result.updateClarityAfterAccept[1].analytics_Storage).toBe('granted');
    expect(result.updateClarityAfterRevoke[1].analytics_Storage).toBe('denied');

    // Google Maps click-to-load facade lifecycle
    expect(result.hasFacadeInitially).toBe(true);
    expect(result.hasIframeInitially).toBe(false);
    expect(result.hasIframeAfterAccept).toBe(true);
    expect(result.hasIframeAfterRevoke).toBe(false);
    expect(result.hasFacadeAfterRevoke).toBe(true);
  });
});
