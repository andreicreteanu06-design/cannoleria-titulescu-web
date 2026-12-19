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
  use: { baseURL: 'http://localhost:4173', trace: 'retain-on-failure' },
  webServer: {
    command: 'npx serve -l 4173 .',
    url: 'http://localhost:4173',
    reuseExistingServer: true,
  },
  projects: [
    { name: 'desktop', use: { ...browser, viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { ...browser, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
    { name: 'reduced-motion', use: { ...browser, viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' } },
  ],
});
