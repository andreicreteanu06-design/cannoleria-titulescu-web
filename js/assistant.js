import { t } from './i18n.js';
import { whatsappUrl } from './config.js';
import { getMenu, esc, price } from './data.js';

// The site assistant: a small help window that answers from what the page and the menu already say.
// No AI and no server: nothing the visitor types leaves the browser. It never confirms a table;
// reservations go to the planner or WhatsApp, where the restaurant replies.

const PHONE = '0773 957 224';
const fold = (s) => s.toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const words = (s) => fold(s).split(/[^a-z0-9]+/).filter(Boolean);

// Word beginnings in Romanian, English and Italian, checked in this order. Each points at an FAQ answer on the page.
const INTENTS = [
  ['reserve', ['rezerv', 'masa', 'book', 'reserv', 'prenot', 'tavol', 'table']],
  ['hours', ['program', 'orar', 'deschi', 'inchi', 'open', 'hour', 'close', 'orari', 'apert', 'chius']],
  ['address', ['unde', 'adres', 'where', 'address', 'dove', 'indiriz', 'ajung', 'direction', 'harta', 'map']],
  ['phone', ['telefon', 'suna', 'call', 'phone', 'chiam', 'numar', 'number', 'numero']],
  ['price', ['pret', 'cost', 'price', 'prezz', 'quanto']],
  ['vegan', ['vegan', 'post', 'lenten', 'magro', 'vegetar']],
  ['allergens', ['alerg', 'allerg', 'gluten', 'lactoz', 'lattos', 'lactos']],
  ['group', ['grup', 'group', 'petrecer', 'party', 'event', 'festa']],
  ['menu', ['meniu', 'menu']],
];
// Words too common to search the menu with.
const STOP = new Set(['aveti', 'ceva', 'care', 'este', 'sunt', 'pentru', 'vreau', 'doresc', 'puteti', 'have', 'with', 'what', 'something', 'some', 'avete', 'qualcosa', 'vorrei', 'pinsa', 'pinse', 'pizza']);

const SUGGESTIONS = ['Care e programul?', 'Cum rezerv o masă?', 'Aveți preparate vegane sau de post?', 'Unde vă găsesc?'];

export function initAssistant() {
  const faq = Object.fromEntries([...document.querySelectorAll('[data-faq]')].map((d) => [d.dataset.faq, {
    q: d.querySelector('summary').textContent.trim(),
    a: d.querySelector('.faq-a').textContent.trim(),
  }]));
  const directions = document.querySelector('#contact a.map-frame')?.href;
  let dishes = [];
  getMenu().then((m) => {
    for (const c of m.chapters) for (const s of c.sections) for (const i of s.items) dishes.push({ ...i, key: fold(i.label), text: fold(`${i.label} ${i.name} ${i.desc || ''}`) });
  }).catch(() => { dishes = []; });

  const link = (href, label, ext) => `<a class="link-quiet" href="${esc(href)}"${ext ? ' target="_blank" rel="noopener"' : ''}>${esc(label)}</a>`;
  const ACT = {
    planner: () => link('#rezervare', t('Alege ziua și ora')),
    whatsapp: () => link(whatsappUrl(), 'WhatsApp', true),
    call: () => link('tel:+40773957224', PHONE),
    directions: () => (directions ? link(directions, t('Indicații în Google Maps'), true) : ''),
    menu: () => link('#meniu', t('Deschide meniul')),
  };
  const reply = (text, acts = []) => ({ text, acts: acts.map((a) => ACT[a]()).filter(Boolean) });
  const fromFaq = (key, acts) => reply(faq[key].a, acts);

  const ANSWERS = {
    reserve: () => fromFaq('reserve', ['planner', 'whatsapp']),
    hours: () => fromFaq('hours', ['planner']),
    address: () => fromFaq('address', ['directions']),
    phone: () => reply(t('Ne poți suna la {phone} sau ne poți scrie pe WhatsApp.', { phone: PHONE }), ['call', 'whatsapp']),
    price: () => fromFaq('price', ['menu']),
    vegan: () => fromFaq('vegan', ['menu']),
    allergens: () => fromFaq('allergens', ['menu', 'call']),
    group: () => fromFaq('group', ['whatsapp', 'call']),
    menu: () => reply(t('Tot meniul e pe site, cu ingredientele și prețurile fiecărui preparat.'), ['menu']),
  };

  function dishList(found) {
    const line = (d) => `${d.label}${d.price ? `, ${price(d.price)}` : ''}${d.desc ? `: ${d.desc}` : ''}`;
    const more = found.length > 5 ? ` ${t('Încă {n} în meniu.', { n: found.length - 5 })}` : '';
    return reply(`${found.slice(0, 5).map(line).join('\n')}${more}`, ['menu', 'planner']);
  }

  function answer(question) {
    const q = fold(question);
    const ws = words(question);
    const named = dishes.filter((d) => d.key.length >= 4 && q.includes(d.key));
    if (named.length) return dishList(named);
    const intent = INTENTS.find(([, stems]) => ws.some((w) => stems.some((s) => w.startsWith(s))));
    if (intent) return ANSWERS[intent[0]]();
    const terms = ws.filter((w) => w.length >= 4 && !STOP.has(w));
    const found = dishes.filter((d) => terms.some((w) => d.text.includes(w)));
    if (found.length) return dishList(found);
    const best = Object.entries(faq)
      .map(([key, f]) => [key, words(f.q).filter((w) => w.length >= 4 && terms.includes(w)).length])
      .sort((a, b) => b[1] - a[1])[0];
    if (best && best[1] > 0) return fromFaq(best[0]);
    return reply(t('Nu găsesc răspunsul pe site. Te ajutăm direct:'), ['call', 'whatsapp']);
  }

  // The window and the corner button.
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'assist-toggle';
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-controls', 'assist');
  toggle.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/></svg><span>${t('Întreabă-ne')}</span>`;

  const box = document.createElement('section');
  box.id = 'assist';
  box.className = 'assist';
  box.dataset.assist = '';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-labelledby', 'assist-title');
  box.hidden = true;
  box.innerHTML = `
    <div class="assist-head">
      <p class="assist-title" id="assist-title">${t('Întreabă Cannoleria')}</p>
      <button type="button" class="assist-close" data-assist-close aria-label="${t('Închide')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
    </div>
    <p class="assist-note">${t('Răspunsuri din meniu și de pe site. Masa o confirmăm noi, pe WhatsApp.')}</p>
    <div class="assist-log" aria-live="polite"></div>
    <div class="assist-suggest">${SUGGESTIONS.map((s) => `<button type="button" class="assist-chip" data-ask="${esc(t(s))}">${esc(t(s))}</button>`).join('')}</div>
    <form class="assist-form">
      <label class="sr-only" for="assist-q">${t('Întrebarea ta')}</label>
      <input id="assist-q" name="q" autocomplete="off" maxlength="200" placeholder="${t('De exemplu: aveți ceva cu trufe?')}">
      <button type="submit" class="btn btn-primary assist-send">${t('Întreabă')}</button>
    </form>`;
  document.body.append(box, toggle);

  const log = box.querySelector('.assist-log');
  const input = box.querySelector('#assist-q');

  function ask(question) {
    const text = question.trim();
    if (!text) return;
    const { text: a, acts } = answer(text);
    log.insertAdjacentHTML('beforeend', `<p class="assist-q">${esc(text)}</p>
      <div class="assist-a">${a.split('\n').map((l) => `<p>${esc(l)}</p>`).join('')}${acts.length ? `<p class="assist-acts">${acts.join('')}</p>` : ''}</div>`);
    log.lastElementChild.scrollIntoView({ block: 'nearest' });
  }

  const setOpen = (open) => {
    box.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (open) input.focus();
    else toggle.focus();
  };
  toggle.addEventListener('click', () => setOpen(box.hidden));
  box.querySelector('[data-assist-close]').addEventListener('click', () => setOpen(false));
  box.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });
  box.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-ask]');
    if (chip) ask(chip.dataset.ask);
    if (e.target.closest('.assist-acts a[href^="#"]')) setOpen(false); // jumping to the planner or the menu: get out of the way
  });
  box.querySelector('form').addEventListener('submit', (e) => {
    e.preventDefault();
    ask(input.value);
    input.value = '';
  });
}
