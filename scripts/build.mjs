// Builds dist/, the folder uploaded to Cloudflare Pages: only what the browser loads, nothing from the workshop.
// Run: npm run build
import { cpSync, rmSync, mkdirSync, readdirSync } from 'node:fs';

const DIST = 'dist';
rmSync(DIST, { recursive: true, force: true });
mkdirSync(DIST);
const rootFiles = readdirSync('.').filter((f) => f.endsWith('.html') || ['favicon.ico', 'robots.txt', 'sitemap.xml', '_headers'].includes(f));
for (const f of rootFiles) cpSync(f, `${DIST}/${f}`);
for (const dir of ['assets', 'css', 'js', 'data']) cpSync(dir, `${DIST}/${dir}`, { recursive: true });
console.log(`dist/ ready: ${rootFiles.length} root files plus assets, css, js, data`);
