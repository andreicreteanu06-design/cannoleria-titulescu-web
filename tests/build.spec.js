import { test, expect } from '@playwright/test';
import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const only = (name) => ({}, info) => test.skip(info.project.name !== name, `${name} only`);

test.describe('publish folder for Cloudflare Pages', () => {
  test.beforeEach(only('desktop'));

  test('npm run build puts the site in dist and leaves the workshop out', () => {
    execSync('node scripts/build.mjs', { stdio: 'pipe' });
    for (const f of ['index.html', '404.html', 'politica-de-cookies.html', 'favicon.ico', 'robots.txt', 'sitemap.xml', '_headers',
      'assets/vendor/gsap.min.js', 'assets/fonts/hanken-grotesk-latin.woff2', 'assets/video/hero-cannoleria.mp4', 'css/tokens.css', 'js/main.js', 'data/menu.json', 'data/i18n/en.json']) {
      expect(existsSync(`dist/${f}`), f).toBe(true);
    }
    for (const f of ['tests', 'node_modules', 'scripts', 'graphify-out', '.impeccable', 'AGENTS.md', 'PRODUCT.md', 'package.json', 'playwright.config.js', 'test-results']) {
      expect(existsSync(`dist/${f}`), f).toBe(false);
    }
    const headers = readFileSync('dist/_headers', 'utf8');
    expect(headers).toContain('X-Content-Type-Options: nosniff');
    expect(headers).toMatch(/\/assets\/\*\n\s+Cache-Control: public, max-age=\d+/);
  });
});
