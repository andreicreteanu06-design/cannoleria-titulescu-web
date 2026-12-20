// Three languages on one page. Romanian is written in the HTML and the data; English and Italian come from
// data/i18n/<lang>.json, keyed by the Romanian text itself, so a sentence never needs a made-up id.
// Italian titles (anything under lang="it") stay Italian in every language: they are part of the brand.

export const LANGS = {
  ro: { name: 'Română', label: 'Limba', locale: 'ro-RO', and: ' și ' },
  en: { name: 'English', label: 'Language', locale: 'en-GB', and: ' and ' },
  it: { name: 'Italiano', label: 'Lingua', locale: 'it-IT', and: ' e ' },
};

const KEY = 'lang';
const fromUrl = new URLSearchParams(location.search).get('lang');
const stored = (() => { try { return localStorage.getItem(KEY); } catch { return null; } })();
export const lang = LANGS[fromUrl] ? fromUrl : LANGS[stored] ? stored : 'ro';
export const locale = LANGS[lang].locale;
export const AND = LANGS[lang].and;

let dict = {};
window.__i18nMissing = new Set(); // read by the tests: every Romanian string shown without a translation

const norm = (s) => s.replace(/\s+/g, ' ').trim();
const fill = (s, vars) => (vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m)) : s);

export function t(ro, vars) {
  if (lang === 'ro' || !ro) return fill(ro, vars);
  const out = dict[norm(ro)];
  if (out === undefined) { window.__i18nMissing.add(norm(ro)); return fill(ro, vars); }
  return fill(out, vars);
}

const ATTRS = ['aria-label', 'alt', 'placeholder', 'title'];
// Words already in another language on purpose (Italian titles, the English scroll cue) and no-script notes stay put.
const skip = (el) => el.closest('[lang="it"]:not(html), [lang="en"]:not(html), [translate="no"], script, style, noscript, [data-lang]');

function translateTree(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const text = norm(n.nodeValue);
    if (!/\p{L}/u.test(text) || skip(n.parentElement)) continue;
    const lead = n.nodeValue.match(/^\s*/)[0];
    const tail = n.nodeValue.match(/\s*$/)[0];
    n.nodeValue = lead + t(text) + tail;
  }
  for (const el of root.querySelectorAll(ATTRS.map((a) => `[${a}]`).join(','))) {
    if (skip(el)) continue;
    for (const a of ATTRS) if (el.hasAttribute(a) && /\p{L}/u.test(el.getAttribute(a))) el.setAttribute(a, t(el.getAttribute(a)));
  }
}

// Before anything else draws: fetch the words, then translate the static page and its head.
export async function initLanguage() {
  if (lang !== 'ro') {
    try { dict = await (await fetch(`data/i18n/${lang}.json`)).json(); } catch { dict = {}; }
    document.documentElement.lang = lang;
    document.title = t(document.title);
    for (const m of document.querySelectorAll('meta[name="description"], meta[property="og:description"]')) m.content = t(m.content);
    translateTree(document.body);
  }
  setCanonical();
  initSwitcher();
}

// The address of the language shown, from the hreflang links in the head (the one place the domain is written).
// Any other query (utm_source and the like) is left out, so shared links do not count as separate pages.
function setCanonical() {
  const home = document.querySelector('link[rel="alternate"][hreflang="x-default"]');
  if (!home) return;
  const link = document.createElement('link');
  link.rel = 'canonical';
  link.href = lang === 'ro' ? home.href : `${home.href}?lang=${lang}`;
  document.head.append(link);
}

function initSwitcher() {
  const root = document.querySelector('[data-lang]');
  if (!root) return;
  const btn = root.querySelector('[data-lang-btn]');
  const list = root.querySelector('[data-lang-list]');
  btn.setAttribute('aria-label', `${LANGS[lang].label}: ${LANGS[lang].name}`);
  btn.querySelector('[data-lang-current]').textContent = lang.toUpperCase();
  btn.querySelector('[data-lang-flag]').innerHTML = root.querySelector(`[hreflang="${lang}"] svg`).outerHTML;
  for (const a of list.querySelectorAll('a')) {
    if (a.hreflang === lang) a.setAttribute('aria-current', 'true');
    a.addEventListener('click', () => { try { localStorage.setItem(KEY, a.hreflang); } catch { /* private mode: the URL still carries it */ } });
  }
  const set = (open) => { btn.setAttribute('aria-expanded', String(open)); list.hidden = !open; };
  btn.addEventListener('click', () => set(list.hidden));
  root.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !list.hidden) { set(false); btn.focus(); } });
  document.addEventListener('click', (e) => { if (!root.contains(e.target)) set(false); });
}
