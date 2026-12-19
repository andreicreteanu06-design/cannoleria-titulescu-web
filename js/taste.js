import { getMenu, getJson, dishIndex, esc, price } from './data.js';
import { waUrl } from './config.js';

// Three answers pick three dishes from the printed menu, then become a WhatsApp table request.
const WHEN = { pranz: 'la prânz', seara: 'seara', cafea: 'pentru o cafea' };
const PARTY = { 1: 'o persoană', 2: 'două persoane', grup: 'un grup de prieteni' };

export async function initTaste() {
  const form = document.querySelector('[data-taste]');
  const list = document.querySelector('[data-picks]');
  const book = document.querySelector('[data-taste-book]');
  const toMenu = document.querySelector('[data-taste-menu]');
  let menu, taste;
  try { [menu, taste] = await Promise.all([getMenu(), getJson('data/taste.json')]); }
  catch { form.closest('section').hidden = true; return; }
  const dishes = dishIndex(menu);
  let first = null;

  function render() {
    const f = new FormData(form);
    const names = taste.picks[`${f.get('moment')}-${f.get('crave')}`] || [];
    const picks = names.map((n) => dishes.get(n)).filter(Boolean);
    first = picks[0];
    list.innerHTML = picks.map((d, i) => `<li class="pick" data-pick style="--i:${i}">
      <p class="pick-line"><span class="pick-name">${esc(d.name)}</span><span class="pick-price">${esc(price(d.price))}</span></p>
      ${d.desc || d.size ? `<p class="pick-desc">${esc([d.desc, d.size].filter(Boolean).join(', '))}</p>` : ''}
    </li>`).join('');
    book.href = waUrl(`Bună ziua, aș vrea o masă ${WHEN[f.get('moment')]} pentru ${PARTY[f.get('party')]}. M-ar tenta: ${picks.map((d) => d.name).join(', ')}.`);
  }
  form.addEventListener('change', render);
  toMenu.addEventListener('click', () => {
    document.getElementById('meniu').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    if (first) document.dispatchEvent(new CustomEvent('menu:goto', { detail: { chapter: first.chapter } }));
  });
  render();
}
