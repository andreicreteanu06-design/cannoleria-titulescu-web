import { MENU_URL } from './config.js';
import { t } from './i18n.js';

// One fetch per file, shared by the book, the recommender, the trays and the ticker.
const cache = new Map();
export function getJson(url) {
  if (!cache.has(url)) {
    cache.set(url, fetch(url).then((r) => {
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
      title: t(s.title),
      lead: s.lead && t(s.lead),
      items: s.items.map((i) => ({ ...i, label: t(i.name), desc: i.desc && t(i.desc) })),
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

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const price = (p) => `${p} lei`;
