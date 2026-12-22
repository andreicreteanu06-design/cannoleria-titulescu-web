import { whatsappUrl } from './config.js';
import { initNav, initHeaderState, initActionBar } from './nav.js';
import { initHero } from './hero.js';
import { initMenu } from './menu.js';
import { initTaste } from './taste.js';
import { initTavolata } from './tavolata.js';
import { initPlanner } from './planner.js';
import { initFavorites } from './favorites.js';
import { initMotion } from './motion.js';
import { initLanguage, t } from './i18n.js';
import { consentManager } from './consent.js';
import { initAssistant } from './assistant.js';
import { initOpenNow } from './open-now.js';
import { initContactForm } from './contact-form.js';
import { getMenu } from './data.js';
import { PRICE_ANSWER, pinsaPrices } from './pinsa-prices.js';

// A link to a section (/#rezervare, from any page): the browser goes there before the film above it takes its full height,
// so once the blocks are in place the page goes there again, unless the visitor has already moved.
let moved = false;
for (const e of ['wheel', 'touchstart', 'pointerdown', 'keydown']) addEventListener(e, () => { moved = true; }, { once: true, passive: true });
const backToTarget = () => { if (!moved && location.hash.length > 1) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' }); };

// The page is already whole as HTML: let the browser show it before the work below. A tab in the background gets no frame, so it waits by the clock.
await new Promise((r) => { requestAnimationFrame(() => setTimeout(r)); setTimeout(r, 200); });
// GSAP measures the page as it starts, so it comes after that first view, and nothing but the motion waits for it. A file that does not arrive leaves the still page.
const motionFiles = Promise.all(['gsap', 'ScrollTrigger'].map((name) => new Promise((done) => {
  const s = Object.assign(document.createElement('script'), { src: new URL(`../assets/vendor/${name}.min.js`, import.meta.url), async: false, onload: done, onerror: done });
  document.head.append(s);
})));

const breath = () => new Promise((r) => { setTimeout(r); }); // between two blocks the browser answers taps and scrolls

await initLanguage(); // the words first, so every block below draws and measures in the chosen language
for (const a of document.querySelectorAll('[data-whatsapp]')) a.href = whatsappUrl();
consentManager.mount({ showBanner: true });
await breath();
initAssistant();
initOpenNow();
initNav();
initHeaderState();
initActionBar();
await breath();
// Each page runs only the parts it holds.
const has = (sel) => document.querySelector(sel);
if (has('[data-planner]')) { initPlanner(); await breath(); }
if (has('[data-contact-form]')) initContactForm();
if (has('[data-pinsa-prices]')) getMenu().then((menu) => { const p = pinsaPrices(menu); if (p) has('[data-pinsa-prices]').textContent = t(PRICE_ANSWER, p); }, () => { /* the built page has its numbers */ });
// Each photo deck fans out the first time it comes into view.
for (const deck of matchMedia('(prefers-reduced-motion: reduce)').matches ? [] : document.querySelectorAll('.gallery-deck')) {
  deck.classList.add('is-stacked');
  new IntersectionObserver(([e], io) => {
    if (!e.isIntersecting) return;
    deck.classList.remove('is-stacked');
    setTimeout(() => deck.classList.add('is-dealt'), 1400); // after the slowest card of the deal has landed
    io.disconnect();
  }, { threshold: 0.35 }).observe(deck);
}
// Every block that fills itself from the data changes the page height; the scroll triggers measure again after.
const filled = Promise.allSettled([
  has('#preferate') && initFavorites(), has('[data-taste]') && initTaste(), (has('[data-trays]') || has('[data-group]')) && initTavolata(),
]).then(() => {
  document.querySelector('[data-trays]')?.dispatchEvent(new Event('filled'));
});
const meniu = document.getElementById('meniu');
const menuBuilt = meniu ? whenNear(meniu).then(async (asked) => {
  await initMenu();
  if (asked) document.dispatchEvent(new CustomEvent('menu:goto', { detail: asked }));
}) : Promise.resolve();

await motionFiles;
const { gsap, ScrollTrigger } = window;
if (gsap && ScrollTrigger) {
  gsap.registerPlugin(ScrollTrigger);
  await breath();
  if (has('#hero')) { initHero(gsap, ScrollTrigger); await breath(); }
  initMotion(gsap, ScrollTrigger);
  initMagnetic(gsap);
  const settle = () => { ScrollTrigger.refresh(); backToTarget(); };
  backToTarget();
  menuBuilt.then(settle);
  Promise.all([filled, document.fonts.ready]).then(settle); // measuring everything is slow on a phone: once for both
} else {
  document.documentElement.classList.remove('js'); // no GSAP: fall back to the still hero
}

// The menu book is the heaviest block to build, so it waits until the reader is about a screen away (the menu is
// already plain HTML in the built page). A dish link that asks for it sooner builds it, then is sent again.
function whenNear(section) {
  let asked = null;
  return new Promise((resolve) => {
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) done(); }, { rootMargin: '100% 0px' });
    const early = (e) => { asked = e.detail; done(); };
    function done() { io.disconnect(); document.removeEventListener('menu:goto', early); resolve(); }
    io.observe(section);
    document.addEventListener('menu:goto', early);
  }).then(() => asked);
}

// Primary buttons lean a little toward a fine pointer. Press feedback stays on the CSS `scale` property.
function initMagnetic(gsap) {
  if (!matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches) return;
  for (const el of document.querySelectorAll('[data-magnetic]')) {
    const x = gsap.quickTo(el, 'x', { duration: 0.5, ease: 'power3.out' });
    const y = gsap.quickTo(el, 'y', { duration: 0.5, ease: 'power3.out' });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      x((e.clientX - r.left - r.width / 2) * 0.2);
      y((e.clientY - r.top - r.height / 2) * 0.3);
    });
    el.addEventListener('pointerleave', () => { x(0); y(0); });
  }
}
