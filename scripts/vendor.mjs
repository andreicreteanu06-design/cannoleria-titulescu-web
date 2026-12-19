// Copies the runtime files the static site serves from node_modules into assets/.
// Run after `npm install` or a version bump: npm run vendor
import { copyFileSync, mkdirSync } from 'node:fs';

const copies = [
  ['node_modules/gsap/dist/gsap.min.js', 'assets/vendor/gsap.min.js'],
  ['node_modules/gsap/dist/ScrollTrigger.min.js', 'assets/vendor/ScrollTrigger.min.js'],
];
const bodoni = 'node_modules/@fontsource-variable/bodoni-moda/files/bodoni-moda';
const hanken = 'node_modules/@fontsource-variable/hanken-grotesk/files/hanken-grotesk';
for (const sub of ['latin', 'latin-ext']) {
  for (const style of ['normal', 'italic']) {
    copies.push([`${bodoni}-${sub}-standard-${style}.woff2`, `assets/fonts/bodoni-moda-${sub}-${style}.woff2`]);
  }
  copies.push([`${hanken}-${sub}-wght-normal.woff2`, `assets/fonts/hanken-grotesk-${sub}.woff2`]);
}

mkdirSync('assets/vendor', { recursive: true });
mkdirSync('assets/fonts', { recursive: true });
for (const [from, to] of copies) copyFileSync(from, to);
console.log(`vendored ${copies.length} files`);
