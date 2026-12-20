import { whatsappUrl } from './config.js';
import { initNav, initHeaderState, initScrollSpy, initActionBar } from './nav.js';
import { initHero } from './hero.js';
import { initMenu } from './menu.js';
import { initTaste } from './taste.js';
import { initTavolata, initTicker } from './tavolata.js';
import { initPlanner } from './planner.js';
import { initFavorites } from './favorites.js';
import { initMotion } from './motion.js';
import { initLanguage } from './i18n.js';
import { consentManager } from './consent.js';
import { initGoogleMapsFacade } from './integrations.js';

const { gsap, ScrollTrigger } = window;

await initLanguage(); // the words first, so every block below draws and measures in the chosen language
for (const a of document.querySelectorAll('[data-whatsapp]')) a.href = whatsappUrl();
consentManager.mount({ showBanner: true });
initGoogleMapsFacade(document.querySelector('[data-consent-map]'), consentManager);
initNav();
initHeaderState();
initScrollSpy();
initActionBar();
initPlanner();
// Every block that fills itself from the data changes the page height; the scroll triggers measure again after.
const filled = Promise.allSettled([initFavorites(), initMenu(), initTaste(), initTavolata(), initTicker()]).then(() => {
  document.querySelector('[data-trays]')?.dispatchEvent(new Event('filled'));
});

if (gsap && ScrollTrigger) {
  gsap.registerPlugin(ScrollTrigger);
  initHero(gsap, ScrollTrigger);
  initMotion(gsap, ScrollTrigger);
  initMagnetic(gsap);
  filled.then(() => ScrollTrigger.refresh());
  document.fonts.ready.then(() => ScrollTrigger.refresh());
} else {
  document.documentElement.classList.remove('js'); // no GSAP: fall back to the still hero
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
