import { MENU_URL } from './config.js';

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
export const getMenu = () => getJson(MENU_URL);

// Every dish by name, with the chapter it sits in.
export function dishIndex(menu) {
  const out = new Map();
  for (const c of menu.chapters) for (const s of c.sections) for (const i of s.items) if (!out.has(i.name)) out.set(i.name, { ...i, chapter: c.id });
  return out;
}

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const price = (p) => `${p} lei`;
