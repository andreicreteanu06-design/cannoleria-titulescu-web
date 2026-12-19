import { assetUrl } from './config.js';
import { getMenu, getJson, dishIndex, esc } from './data.js';
import { t, AND } from './i18n.js';

const TURN_MS = 3000; // one dish every three seconds

// "a, b, c și d" -> rows; only the last "și" (or "and", "e") splits, so "carne de vită și porc" stays one row.
function rows(desc) {
  const parts = desc.split(', ');
  const last = parts.pop().split(AND);
  return [...parts, ...last];
}

// The favourites: a turntable under three spotlights, turning on its own until someone takes the controls.
export async function initFavorites() {
  const root = document.querySelector('#preferate');
  const ring = root?.querySelector('[data-favs-ring]');
  if (!ring) return;
  const [menu, data] = await Promise.all([getMenu(), getJson('data/favorites.json')]);
  const dishes = dishIndex(menu);
  const list = data.dishes.filter((d) => dishes.has(d.name));
  const n = list.length;

  ring.innerHTML = list.map((d, i) => {
    const item = dishes.get(d.name);
    const img = (w) => assetUrl(`assets/img/preferate/${d.img}-${w}.webp`);
    return `<li class="fav" data-fav role="group" aria-roledescription="${esc(t('preparat'))}" aria-label="${esc(t('{i} din {n}', { i: i + 1, n }))}" style="--g: var(--green-${(i % 5) + 1})">
      <div class="fav-shot"><img src="${img(900)}" srcset="${img(480)} 480w, ${img(900)} 900w" sizes="(min-width: 64rem) 22rem, 64vw" alt="${esc(`${t(d.kind)} ${item.label}`)}" loading="lazy" decoding="async"></div>
      <div class="fav-table">
        <div class="fav-col" data-fav-column><span>${esc(t(d.kind))}</span></div>
        <div class="fav-body">
          <h3 class="fav-name" data-fav-name>${esc(item.label)}</h3>
          <ul class="fav-ing" role="list" data-fav-ingredients>${rows(item.desc).map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
        </div>
      </div>
    </li>`;
  }).join('');

  const cards = [...ring.children];
  const stage = root.querySelector('[data-favs]');
  const band = root.querySelector('[data-favs-band]');
  const play = root.querySelector('[data-favs-play]');
  const live = root.querySelector('[data-favs-live]');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let at = 0, turns = 0, paused = still.matches, inView = false, held = false, timer = 0;

  function place(announce) {
    cards.forEach((c, i) => {
      let o = (i - at + n) % n;
      if (o > n / 2) o -= n; // -2..2
      c.style.setProperty('--o', o);
      c.style.setProperty('--d', Math.abs(o));
      c.classList.toggle('is-current', o === 0);
      c.inert = o !== 0;
    });
    band.style.setProperty('--turn', `${turns * (360 / n)}deg`);
    stage.classList.remove('is-turning'); void stage.offsetWidth; stage.classList.add('is-turning');
    if (announce) live.textContent = `${dishes.get(list[at].name).label}, ${t('{i} din {n}', { i: at + 1, n })}`;
  }
  const go = (step, announce = true) => { at = (at + step + n) % n; turns += step; place(announce); };

  function setPaused(p) {
    paused = p;
    play.setAttribute('aria-label', t(p ? 'Pornește rotirea' : 'Oprește rotirea'));
    root.classList.toggle('is-paused', p);
    schedule();
  }
  function schedule() {
    clearInterval(timer);
    if (!paused && inView && !held && !document.hidden) timer = setInterval(() => go(1, false), TURN_MS);
  }

  root.querySelector('[data-favs-next]').addEventListener('click', () => { setPaused(true); go(1); });
  root.querySelector('[data-favs-prev]').addEventListener('click', () => { setPaused(true); go(-1); });
  play.addEventListener('click', () => setPaused(!paused));
  stage.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); setPaused(true); go(e.key === 'ArrowRight' ? 1 : -1); }
  });
  // hover or focus inside holds the turn, so nobody reads a moving table
  stage.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { held = true; schedule(); } });
  stage.addEventListener('pointerleave', () => { held = false; schedule(); });
  stage.tabIndex = 0; // arrows turn it once it has focus
  stage.addEventListener('focusin', () => { held = true; schedule(); });
  stage.addEventListener('focusout', () => { held = false; schedule(); });
  let x0 = null;
  stage.addEventListener('pointerdown', (e) => { x0 = e.clientX; });
  stage.addEventListener('pointerup', (e) => {
    if (x0 === null) return;
    const dx = e.clientX - x0; x0 = null;
    if (Math.abs(dx) > 40) { setPaused(true); go(dx < 0 ? 1 : -1); }
  });
  new IntersectionObserver(([e]) => { inView = e.isIntersecting; schedule(); }, { threshold: 0.35 }).observe(stage);
  document.addEventListener('visibilitychange', schedule);

  place(false);
  setPaused(paused);
}
