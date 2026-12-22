import { defineConfig } from '@playwright/test';

// Edge ships H.264, Playwright's bundled Chromium does not, and Edge is already installed on Windows.
const browser = { channel: 'msedge' };

export default defineConfig({
  testDir: 'tests',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'retain-on-failure',
    // A visitor who already said no to the optional cookies, so the banner does not cover what other tests click.
    // tests/consent.spec.js starts without it.
    storageState: { cookies: [], origins: [{ origin: 'http://localhost:4173', localStorage: [{ name: 'cannoleria_consent_v1', value: JSON.stringify({ version: 1, preferences: { necessary: true, preferences: false, analytics: false, marketing: false } }) }] }] },
  },
  webServer: {
    // The build runs once, before any test: rebuilding dist/ while other tests read it serves them half a site.
    command: `node scripts/build.mjs && node scripts/serve.mjs ${process.env.SITE_DIR || '.'} 4173`, // SITE_DIR=dist checks the folder that gets published
    url: 'http://localhost:4173',
    reuseExistingServer: true,
  },
  projects: [
    { name: 'desktop', use: { ...browser, viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { ...browser, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
    { name: 'reduced-motion', use: { ...browser, viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' } },
  ],
});
