import { getMenu, getJson, esc, price } from './data.js';
import { waUrl, assetUrl } from './config.js';
import { upcoming, past, eventsHtml, pastHtml, today } from './events.js';
import { t, locale } from './i18n.js';

// The mini cannoli trays come from the printed menu, the events from data/events.json.
// Each page fills only the parts it holds: the trays on the home page, the group table and the evenings on Evenimente.
export async function initTavolata() {
  const group = document.querySelector('[data-group]');
  if (group) group.href = waUrl(t('Bună ziua, am vrea o masă pentru un grup. Suntem … persoane și ne-ar plăcea să venim pe …'));
  const ask = document.querySelector('[data-trays-ask]');
  if (ask) ask.href = waUrl(t('Bună ziua, aș vrea să comand o tavă de mini cannoli.'));
  const trays = document.querySelector('[data-trays]');
  if (trays) try {
    const menu = await getMenu();
    const items = menu.chapters.flatMap((c) => c.sections.flatMap((s) => s.items)).filter((i) => i.name.startsWith('Mini cannoli'));
    trays.hidden = !items.length;
    trays.innerHTML = items.map((i) => `<article class="tray">
      <p class="tray-price">${esc(price(i.price))}</p>
      <h3 class="tray-name">${esc(i.label.replace(/^Mini cannoli,\s*/i, ''))}</h3>
      ${i.desc ? `<p class="tray-desc">${esc(i.desc)}</p>` : ''}
    </article>`).join('');
  } catch { trays.hidden = true; }

  const next = document.querySelector('[data-events="next"]');
  if (next) try {
    const { events } = await getJson('data/events.json');
    const how = { t, locale, asset: assetUrl };
    next.innerHTML = eventsHtml(upcoming(events, today()), how);
    document.querySelector('[data-events="past"]').innerHTML = pastHtml(past(events, today()), how);
  } catch { /* the events the build wrote stay */ }
}
