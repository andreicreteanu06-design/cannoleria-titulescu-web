import { getMenu, getJson, dishIndex, esc, price } from './data.js';
import { waUrl } from './config.js';
import { t } from './i18n.js';

// Cosa ti va: the guest says which tastes they like and what they avoid; we show the dishes from the printed menu
// that carry those tastes, and why. The tastes are read off each dish's own ingredient list, never made up.
const TASTES = {
  trufe: /trufe/,
  cremos: /burrata|gorgonzola|ricotta|pecorino|parmezan|parmigiano|grana/,
  mezeluri: /prosciutto|salam|mortadella|speck|guanciale|porchetta|salsiccia|ventricina/,
  picant: /picant|peperoncin/,
  mare: /creveți|\bton\b|anșoa/,
  legume: /zucchine|vinete|ardei|ciuperci|sparanghel|spanac|cartofi/,
  proaspat: /rucola|roșii cherry|busuioc|iceberg/,
  fistic: /fistic|pistacchio/,
};
const AVOID = {
  carne: /prosciutto|salam|mortadella|speck|guanciale|porchetta|salsiccia|ventricina|carne|vită|porc|oaie|ossobuco|rasol|bolognese|cârnați|\bcotto\b/,
  peste: TASTES.mare,
};
const KINDS = { pinsa: ['pinsa'], panino: ['panino'], forno: ['forno'], antipasti: ['antipasti'], orice: ['pinsa', 'panino', 'forno', 'antipasti'] };

export async function initTaste() {
  const form = document.querySelector('[data-taste]');
  const list = document.querySelector('[data-picks]');
  const empty = document.querySelector('[data-taste-empty]');
  const actions = document.querySelector('[data-taste-actions]');
  const book = document.querySelector('[data-taste-book]');
  const toMenu = document.querySelector('[data-taste-menu]');
  let raw, shown;
  try { [raw, shown] = await Promise.all([getJson('data/menu.json'), getMenu()]); }
  catch { form.closest('section').hidden = true; return; }
  const labels = Object.fromEntries([...form.querySelectorAll('input[name="like"]')].map((i) => [i.value, i.nextElementSibling.textContent.trim()]));
  const dishes = dishIndex(shown);

  // Every described dish once, in menu order, with the tastes its ingredients carry.
  const seen = new Set();
  const pool = raw.chapters.flatMap((c) => c.sections.flatMap((s) => s.items.map((i) => ({ ...i, chapter: c.id }))))
    .filter((i) => i.desc && !seen.has(i.name) && seen.add(i.name))
    .map((i) => {
      const text = `${i.name} ${i.desc}`.toLowerCase();
      return { ...i, text, tastes: Object.keys(TASTES).filter((k) => TASTES[k].test(text)) };
    });

  let picks = [];
  function render() {
    const f = new FormData(form);
    const like = f.getAll('like');
    const avoid = f.getAll('avoid');
    const kinds = KINDS[f.get('kind')] ?? KINDS.orice;
    // Closest match first: how much of the dish is what the guest asked for, against everything they asked for.
    picks = like.length ? pool
      .filter((d) => kinds.includes(d.chapter) && !avoid.some((a) => AVOID[a].test(d.text)))
      .map((d) => ({ d, hit: d.tastes.filter((k) => like.includes(k)) }))
      .filter((p) => p.hit.length)
      .map((p) => ({ ...p, score: p.hit.length / Math.sqrt(p.d.tastes.length * like.length) }))
      .sort((a, b) => b.score - a.score || b.hit.length - a.hit.length)
      .slice(0, 3) : [];
    empty.hidden = Boolean(picks.length);
    empty.textContent = t(like.length ? 'Nimic din meniu nu se potrivește cu toate alegerile. Încearcă un gust în plus sau alt fel de masă.' : 'Alege cel puțin un gust și îți arătăm ce se potrivește.');
    actions.hidden = !picks.length;
    list.innerHTML = picks.map(({ d, hit }, i) => {
      const shownDish = dishes.get(d.name);
      return `<li class="pick" data-pick style="--i:${i}">
      <p class="pick-line"><span class="pick-name">${esc(shownDish.label)}</span><span class="pick-price">${esc(price(d.price))}</span></p>
      <p class="pick-desc">${esc(shownDish.desc)}</p>
      <p class="pick-why">${esc(t('Pentru că îți place: {tastes}', { tastes: hit.map((k) => labels[k].toLowerCase()).join(', ') }))}</p>
    </li>`;
    }).join('');
    book.href = waUrl(t('Bună ziua, aș vrea să rezerv o masă. M-ar tenta: {dishes}.', { dishes: picks.map(({ d }) => dishes.get(d.name).label).join(', ') }));
  }
  form.addEventListener('change', render);
  toMenu.addEventListener('click', () => {
    document.getElementById('meniu').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    const first = picks[0]?.d;
    if (first) document.dispatchEvent(new CustomEvent('menu:goto', { detail: { chapter: first.chapter, dish: dishes.get(first.name).label } }));
  });
  render();
}
