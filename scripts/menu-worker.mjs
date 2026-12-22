// Runs on Cloudflare for one address, data/menu.json (the build copies it to dist/_worker.js): the menu published with the
// site, filled with the dishes the restaurant keeps in the "Meniu" tab of its Google Sheet (google-apps-script/Meniu.gs).
// The guest's browser never talks to Google for it. When Google is slow, down or sends nothing usable, the last good menu
// goes out, and without one the published file.
const SHEET = 'SHEET_URL'; // the build writes the Apps Script address here, from data-booking-url in index.html
const PATH = '/data/menu.json';
const FRESH = 60_000; // ms between two questions to Google
const PATIENCE = 2_500; // ms a guest waits for a newer menu
const PRICE = /^[1-9]\d{0,3}( \/ [1-9]\d{0,3})*$/;

// The site's own chapters, sections and allergens, with the Sheet's dishes in them, in the Sheet's order.
export function withDishes(menu, dishes) {
  const good = dishes.filter((d) => d?.name && PRICE.test(d.price));
  const chapters = menu.chapters.map((c) => ({
    ...c,
    sections: c.sections.map((s) => ({ ...s, items: good.filter((d) => d.section === s.title).map(({ section, ...item }) => item) })).filter((s) => s.items.length),
  })).filter((c) => c.sections.length);
  if (!chapters.length) throw new Error('the Sheet has no dish to show');
  return { ...menu, chapters };
}

async function fromSheet(env, key) {
  const [menu, sheet] = await Promise.all([
    env.ASSETS.fetch(key).then((r) => r.json()),
    fetch(SHEET, { signal: AbortSignal.timeout(20_000) }).then((r) => r.json()),
  ]);
  const body = JSON.stringify(withDishes(menu, sheet.dishes));
  await caches.default.put(key, new Response(body, { headers: { 'Cache-Control': 'public, max-age=2592000', 'X-Saved': String(Date.now()) } }));
  return body;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname !== PATH) return env.ASSETS.fetch(request);
    const key = url.origin + PATH;
    const send = (body) => new Response(body, { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' } });
    const kept = await caches.default.match(key);
    if (kept && Date.now() - Number(kept.headers.get('X-Saved')) < FRESH) return send(kept.body);
    const newer = fromSheet(env, key).catch((e) => { console.error('menu:', e.message); return null; });
    ctx.waitUntil(newer); // a late answer still serves the next guest
    const body = await Promise.race([newer, new Promise((r) => { setTimeout(r, PATIENCE); })]);
    return body ? send(body) : kept ? send(kept.body) : env.ASSETS.fetch(request);
  },
};
