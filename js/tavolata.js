import { getMenu, getJson, esc, price } from './data.js';
import { waUrl } from './config.js';
import { t, locale } from './i18n.js';

// Group tables: the mini cannoli trays come from the printed menu; special evenings only when the restaurant lists one.
export async function initTavolata() {
  document.querySelector('[data-group]').href = waUrl(t('Bună ziua, am vrea o masă pentru un grup. Suntem … persoane și ne-ar plăcea să venim pe …'));
  const trays = document.querySelector('[data-trays]');
  try {
    const menu = await getMenu();
    const items = menu.chapters.flatMap((c) => c.sections.flatMap((s) => s.items)).filter((i) => i.name.startsWith('Mini cannoli'));
    trays.innerHTML = items.map((i) => `<article class="tray">
      <p class="tray-price">${esc(price(i.price))}</p>
      <h3 class="tray-name">${esc(i.label)}</h3>
      ${i.desc ? `<p class="tray-desc">${esc(i.desc)}</p>` : ''}
    </article>`).join('');
  } catch { trays.hidden = true; }

  try {
    const { events } = await getJson('data/events.json');
    const list = document.querySelector('[data-events]');
    if (!events.length) return;
    list.innerHTML = events.map((e) => `<li class="event"><time datetime="${esc(e.date)}">${esc(new Date(`${e.date}T12:00`).toLocaleDateString(locale, { day: 'numeric', month: 'long' }))}</time><h3>${esc(e.title)}</h3><p>${esc(e.text)}</p></li>`).join('');
    list.hidden = false;
  } catch { /* no events file: nothing to announce */ }
}

// The ticker under the story: a few real dishes with their prices, looping.
const TICKER = ['Margherita', 'Crudo', 'Mortadella pistacchio e burrata', 'Cannolo sicilian', 'Tiramisù autentic', 'Hugo', 'Espresso', 'Limonadă siciliană', 'Lasagna alla bolognese'];
export async function initTicker() {
  const track = document.querySelector('[data-ticker]');
  try {
    const menu = await getMenu();
    const all = new Map(menu.chapters.flatMap((c) => c.sections.flatMap((s) => s.items)).map((i) => [i.name, i]));
    const run = TICKER.filter((n) => all.has(n)).map((n) => `<span class="tick">${esc(all.get(n).label)} <b>${esc(price(all.get(n).price))}</b></span>`).join('');
    track.innerHTML = `<div class="ticker-run">${run}</div><div class="ticker-run">${run}</div>`;
  } catch { track.closest('.ticker').hidden = true; }
}
