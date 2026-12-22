import { MENU_URL } from './config.js';
import { t, lang } from './i18n.js';

// One fetch per file, shared by the book, the recommender, and the trays.
const cache = new Map();
export function getJson(url) {
  if (!cache.has(url)) {
    cache.set(url, fetch(new URL(`../${url}`, import.meta.url)).then((r) => { // beside js/, so en/ and it/ find it too
      if (!r.ok) throw new Error(`${url} ${r.status}`);
      return r.json();
    }));
  }
  return cache.get(url);
}
// The printed menu in the reader's language. `name` stays the Romanian key other files point at; `label` is what shows.
let menuCopy;
export const getMenu = () => (menuCopy ??= getJson(MENU_URL).then((m) => ({
  ...m,
  chapters: m.chapters.map((c) => ({
    ...c,
    name: t(c.name),
    sections: c.sections.map((s) => ({
      ...s,
      key: s.title, // the Romanian title and ingredients stay beside the shown ones, for rules that read them
      title: t(s.title),
      items: s.items.map((i) => { // a dish from the restaurant's Sheet brings its own translations
        const own = i[lang] ?? {};
        return { ...i, label: own.name || t(i.name), desc: i.desc && (own.desc || t(i.desc)), roDesc: i.desc };
      }),
    })),
  })),
  allergens: m.allergens && { intro: t(m.allergens.intro), groups: m.allergens.groups.map((g) => t(g)), notice: t(m.allergens.notice) },
})));

// Every dish by name, with the chapter it sits in.
export function dishIndex(menu) {
  const out = new Map();
  for (const c of menu.chapters) for (const s of c.sections) for (const i of s.items) if (!out.has(i.name)) out.set(i.name, { ...i, chapter: c.id });
  return out;
}

export { esc } from './esc.js';
export const price = (p) => `${p} lei`;
