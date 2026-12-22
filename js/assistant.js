import { t } from './i18n.js';
import { waUrl, whatsappUrl, WA_ICON, assetUrl } from './config.js';
import { esc } from './data.js';

// The site assistant: a small help window that answers from what the page and the menu already say.
// No AI and no server: nothing the visitor types leaves the browser. It never confirms a table;
// reservations go to the planner or WhatsApp, where the restaurant replies.

const PHONE = '0773 957 224';
const DIRECTIONS = 'https://www.google.com/maps/dir/?api=1&destination=Cannoleria%20Titulescu%2C%20%C8%98os.%20Nicolae%20Titulescu%2092%2C%20Bucure%C8%99ti';
const SUGGESTIONS = ['Care e programul?', 'Cum rezerv o masă?', 'Aveți preparate vegane sau de post?', 'Unde vă găsesc?'];

export function initAssistant() {
  // The answers live in their own file, fetched when the window first opens.
  let answers;
  const answersReady = () => (answers ??= import('./assistant-answers.js').then((m) => m.loadAnswers()).catch((e) => { answers = null; throw e; }));

  const link = (href, label, ext) => `<a class="link-quiet" href="${esc(href)}"${ext ? ' target="_blank" rel="noopener"' : ''}>${esc(label)}</a>`;
  const whatsapp = (href) => `<a class="btn btn-whatsapp" href="${esc(href)}" target="_blank" rel="noopener">${WA_ICON}WhatsApp</a>`;
  const ACT = {
    planner: () => link('./#rezervare', t('Alege ziua și ora')),
    whatsapp: () => whatsapp(whatsappUrl()),
    ask: (r, question) => whatsapp(waUrl(question)), // the site has no answer: the question itself becomes the message
    call: () => link('tel:+40773957224', PHONE),
    directions: () => link(DIRECTIONS, t('Indicații în Google Maps'), true),
    menu: (r) => (document.getElementById('meniu') ? `<a class="link-quiet" href="#meniu" data-chapter="${esc(r.chapter ?? '')}">${esc(t('Deschide meniul'))}</a>` : link('meniu', t('Deschide meniul'))),
    taste: () => link('meniu#gusto', t('Găsește pinsa după gust')),
    story: () => link('povestea', t('Povestea noastră')),
    events: () => link('evenimente', t('Evenimente')),
    contact: () => link('contact', t('Pagina de contact')),
    mail: () => link('mailto:titulescu@cannoleria.ro', 'titulescu@cannoleria.ro'),
    instagram: () => link('https://www.instagram.com/cannoleria.titulescu/', 'Instagram', true),
    tiktok: () => link('https://www.tiktok.com/@cannoleria.titulescu', 'TikTok', true),
  };

  // The window and the corner button.
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'assist-toggle';
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-controls', 'assist');
  toggle.innerHTML = `<img class="assist-avatar" src="${assetUrl('assets/branding/asistent-avatar.webp')}" width="192" height="192" alt=""><span class="assist-label">${t('Asistentul Cannoleria')}</span>`;

  const box = document.createElement('section');
  box.id = 'assist';
  box.className = 'assist';
  box.dataset.assist = '';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-labelledby', 'assist-title');
  box.hidden = true;
  box.innerHTML = `
    <div class="assist-head">
      <img class="assist-avatar" src="${assetUrl('assets/branding/asistent-avatar.webp')}" width="192" height="192" alt=""><p class="assist-title" id="assist-title">${t('Asistentul Cannoleria')}</p>
      <button type="button" class="assist-close" data-assist-close aria-label="${t('Închide')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
    </div>
    <p class="assist-note">${t('Răspunsuri din meniu și de pe site. Ce scrii aici rămâne în browserul tău.')}</p>
    <div class="assist-a assist-hello"><p>${t('Ciao. Îți spun ce avem în meniu, cât costă, ce ingrediente are un preparat, când suntem deschiși și cum ajungi la noi. Pentru o masă, te trimit la calendar.')}</p></div>
    <div class="assist-log" aria-live="polite"></div>
    <div class="assist-suggest">${SUGGESTIONS.map((s) => `<button type="button" class="assist-chip" data-ask="${esc(t(s))}">${esc(t(s))}</button>`).join('')}</div>
    <form class="assist-form">
      <label class="sr-only" for="assist-q">${t('Întrebarea ta')}</label>
      <input id="assist-q" name="q" autocomplete="off" maxlength="200" placeholder="${t('De exemplu: aveți ceva cu trufe?')}">
      <button type="submit" class="btn btn-primary assist-send">${t('Întreabă')}</button>
    </form>`;
  // A one-time hint, a few seconds in, so a first visitor knows what the corner button is for.
  const hint = document.createElement('div');
  hint.className = 'assist-hint';
  hint.dataset.assistHint = '';
  hint.hidden = true;
  hint.innerHTML = `<button type="button" class="assist-hint-open">${t('Cauți ceva anume? Te ajut cu meniul, prețurile și programul.')}</button>
    <button type="button" class="assist-hint-close" aria-label="${t('Închide')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`;
  document.body.append(box, hint, toggle);
  const SEEN = 'assist-hint-seen';
  const seen = () => { try { return sessionStorage.getItem(SEEN); } catch { return '1'; } };
  const dismiss = () => { hint.hidden = true; try { sessionStorage.setItem(SEEN, '1'); } catch { /* private mode: it just shows again */ } };
  // On the home page the corner button and its hint wait until the film has played through, so the film has the screen to itself.
  const hero = document.getElementById('hero');
  let hintTimer;
  const place = () => {
    const film = hero?.closest('.pin-spacer') ?? hero; // GSAP wraps the pinned hero; without the film it is the plain section
    const wait = !!film && box.hidden && scrollY + innerHeight < film.offsetTop + film.offsetHeight - 2;
    toggle.classList.toggle('assist-wait', wait);
    hint.classList.toggle('assist-wait', wait);
    if (!wait && !hintTimer && !seen()) hintTimer = setTimeout(() => { if (box.hidden && !seen()) hint.hidden = false; }, 5000);
  };
  addEventListener('scroll', place, { passive: true });
  addEventListener('resize', place);
  new ResizeObserver(place).observe(document.body); // GSAP pins the hero after this runs, which makes the page taller
  place();
  hint.querySelector('.assist-hint-open').addEventListener('click', () => { dismiss(); setOpen(true); });
  hint.querySelector('.assist-hint-close').addEventListener('click', dismiss);

  const log = box.querySelector('.assist-log');
  const input = box.querySelector('#assist-q');

  async function ask(question) {
    const text = question.trim();
    if (!text) return;
    const r = await answersReady().then((answer) => answer(text), () => ({ text: t('Nu găsesc răspunsul pe site. Te ajutăm direct:'), acts: ['ask', 'call'] }));
    log.insertAdjacentHTML('beforeend', `<p class="assist-q">${esc(text)}</p>
      <div class="assist-a">${r.text.split('\n').map((l) => `<p>${esc(l)}</p>`).join('')}${r.acts.length ? `<p class="assist-acts">${r.acts.map((a) => ACT[a](r, text)).join('')}</p>` : ''}</div>`);
    log.scrollTop = log.lastElementChild.previousElementSibling.offsetTop - log.firstElementChild.offsetTop; // a long answer is read from its question down
  }

  const setOpen = (open) => {
    if (open) { dismiss(); answersReady().catch(() => {}); }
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
    const a = e.target.closest('.assist-acts a[href*="#"]');
    if (a?.dataset.chapter) document.dispatchEvent(new CustomEvent('menu:goto', { detail: { chapter: a.dataset.chapter } }));
    if (a && a.pathname === location.pathname) setOpen(false); // jumping to the planner or the menu: get out of the way
  });
  box.querySelector('form').addEventListener('submit', (e) => {
    e.preventDefault();
    ask(input.value);
    input.value = '';
  });
}
