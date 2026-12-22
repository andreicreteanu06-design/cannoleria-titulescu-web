// Builds dist/, the folder uploaded to Cloudflare Pages: only what the browser loads, nothing from the workshop.
// Every page is written out in each language (/meniu, /en/meniu, /it/meniu), the menu page with the prices in the HTML,
// so search engines and AI assistants that run no JavaScript read the same page people see. Run: npm run build
// Before publishing: npm run build:live, which first takes the menu from the restaurant's Google Sheet, as visitors see it.
import { cpSync, rmSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { buildSync, transformSync } from 'esbuild';
import { withDishes } from './menu-worker.mjs';
import { PRICE_ANSWER, pinsaPrices } from '../js/pinsa-prices.js';
import { upcoming, past, eventsHtml, pastHtml, eventNodes, today } from '../js/events.js';

const DIST = 'dist';
const SITE = 'https://cannoleriatitulescu.ro/';
const LANGS = { ro: { url: SITE, locale: 'ro_RO' }, en: { url: `${SITE}en/`, locale: 'en_GB' }, it: { url: `${SITE}it/`, locale: 'it_IT' } };
// The pages of the menu bar: file name and the address it is served at (Cloudflare Pages drops .html).
const PAGES = { index: '', povestea: 'povestea', meniu: 'meniu', evenimente: 'evenimente', galerie: 'galerie', contact: 'contact' };
const read = (f) => readFileSync(f, 'utf8');
const SHEET = read('index.html').match(/data-booking-url="([^"]+)"/)[1];
let menu = JSON.parse(read('data/menu.json'));
if (process.argv.includes('--live')) {
  try { menu = withDishes(menu, (await (await fetch(SHEET)).json()).dishes); } catch (e) { // stops before dist/ is touched: better the site online now than old prices
    throw new Error('The Google Sheet did not send the menu. Is Meniu.gs in the Apps Script project, with a new version deployed?', { cause: e });
  }
}
const ALL_EVENTS = JSON.parse(read('data/events.json')).events;
const EVENTS = upcoming(ALL_EVENTS, today());
const CLOSED_DAYS = read('js/config.js').match(/CLOSED_DAYS = (\[[^\]]*\])/)[1].match(/\d{4}-\d{2}-\d{2}/g);

rmSync(DIST, { recursive: true, force: true });
mkdirSync(DIST);
const rootFiles = readdirSync('.').filter((f) => f.endsWith('.html') || ['favicon.ico', 'robots.txt', '_headers'].includes(f));
for (const f of rootFiles) cpSync(f, `${DIST}/${f}`);
// The 4K film stays in the workshop: the page shows it as frames (assets/img/hero-frames), cut from it.
for (const dir of ['assets', 'css', 'js', 'data']) cpSync(dir, `${DIST}/${dir}`, { recursive: true, filter: (f) => !/(^|[\\/])assets[\\/]video([\\/]|$)/.test(f) });

writeFileSync(`${DIST}/data/menu.json`, JSON.stringify(menu));
// The one piece that runs on Cloudflare, and the one address it runs for.
writeFileSync(`${DIST}/_worker.js`, read('scripts/menu-worker.mjs').replace("'SHEET_URL'", `'${SHEET}'`));
writeFileSync(`${DIST}/_routes.json`, JSON.stringify({ version: 1, include: ['/data/menu.json'], exclude: [] }));

// The styles travel inside each page, seven files as one: the first paint waits for nothing but the page itself.
const CSS_LINKS = /(?:[ \t]*<link rel="stylesheet" href="css\/[\w-]+\.css">\r?\n)+/;
const cssFiles = (html) => [...(html.match(CSS_LINKS)?.[0] ?? '').matchAll(/href="(css\/[\w-]+\.css)"/g)].map((m) => m[1]);
const BUNDLE = cssFiles(read('index.html'));
const STYLES = transformSync(BUNDLE.map(read).join('\n'), { loader: 'css', minify: true }).code.trim().replaceAll('../assets/', '/assets/');
// main.js and all it imports as one file; the assistant's answers stay apart, asked for when someone opens it.
const { metafile } = buildSync({ entryPoints: ['js/main.js'], bundle: true, splitting: true, minify: true, format: 'esm', target: 'es2022', outdir: `${DIST}/js`, chunkNames: '[name]-[hash]', allowOverwrite: true, metafile: true });
const PRELOAD = metafile.outputs[`${DIST}/js/main.js`].imports.filter((i) => i.kind === 'import-statement').map((i) => `\n  <link rel="modulepreload" href="${i.path.slice(DIST.length + 1)}">`).join('');

// --- translation, by the same rules js/i18n.js applies in the browser ---
const decode = (s) => s.replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (m, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: '\u00a0' })[e]);
const encode = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const norm = (s) => s.replace(/\s+/g, ' ').trim();
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const ATTRS = ['aria-label', 'alt', 'placeholder', 'title'];
// Words already in another language on purpose stay put, as in i18n.js skip(); <html lang> is not one of them.
const skips = (tag) => !/^<html/i.test(tag) && /\s(lang="(it|en)"|translate="no"|data-lang)[\s=>/]/.test(tag);

function translate(html, dict) {
  const t = (ro) => dict[norm(ro)];
  const stack = []; // open elements: [name, skips]
  const skipped = () => stack.some(([, s]) => s);
  return html.replace(/<!--[\s\S]*?-->|<(script|style|noscript)\b[\s\S]*?<\/\1>|<\/?[a-zA-Z][^>]*>|[^<]+/g, (tok, raw) => {
    if (raw || tok.startsWith('<!--')) return tok;
    if (tok.startsWith('</')) {
      const at = stack.map(([n]) => n).lastIndexOf(tok.slice(2, -1).trim().toLowerCase());
      if (at >= 0) stack.length = at;
      return tok;
    }
    if (tok.startsWith('<')) {
      const name = tok.match(/^<([a-zA-Z0-9-]+)/)[1].toLowerCase();
      const self = skips(tok);
      const hidden = self || skipped();
      if (!VOID.has(name) && !tok.endsWith('/>')) stack.push([name, self]);
      if (hidden) return tok;
      return tok.replace(/\s(aria-label|alt|placeholder|title|content)="([^"]*)"/g, (m, a, v) => {
        if (a === 'content' && !/name="description"|property="og:description"/.test(tok)) return m;
        const out = /\p{L}/u.test(v) && t(decode(v));
        return out ? ` ${a}="${encode(out).replace(/"/g, '&quot;')}"` : m;
      });
    }
    if (skipped() || !/\p{L}/u.test(tok)) return tok;
    const out = t(decode(tok));
    return out ? tok.match(/^\s*/)[0] + encode(out) + tok.match(/\s*$/)[0] : tok;
  });
}

// One folder down (/en/, /it/), every page-relative address climbs back to the site root,
// except the links between the site's own pages, which stay in the language folder.
const PAGE_LINK = new RegExp(`^(\\./|${Object.values(PAGES).filter(Boolean).join('|')})(#|$)`);
const up = (v) => (/^(#|\/|\?|[a-z]+:)/i.test(v) || PAGE_LINK.test(v) ? v : `../${v}`);
const rebase = (html) => html
  .replace(/\s(src|href|poster|data-src|data-poster-end)="([^"]*)"/g, (m, a, v) => ` ${a}="${up(v)}"`)
  .replace(/\ssrcset="([^"]*)"/g, (m, v) => ` srcset="${v.split(',').map((p) => p.trim().replace(/^\S+/, up)).join(', ')}"`);

// The menu as plain HTML inside the book's stage; js/menu.js replaces it with the book.
function staticMenu(t, lang) {
  const item = (i) => `<li><span>${encode(i[lang]?.name || t(i.name))}</span>${i.desc ? ` <small>${encode(i[lang]?.desc || t(i.desc))}</small>` : ''}${i.size ? ` <small>${encode(i.size)}</small>` : ''} <b>${i.price} lei</b></li>`;
  const chapters = menu.chapters.map((c) => `<section><h2>${encode(t(c.name))}</h2>${c.sections.map((s) => `<h3>${encode(t(s.title))}</h3><ul>${s.items.map(item).join('')}</ul>`).join('')}</section>`);
  return `<details class="menu-static" data-menu-static><summary>${encode(t('Meniul complet, cu prețuri'))}</summary>\n${chapters.join('\n')}\n</details>`;
}

// What Google and assistants read, one graph per page: the restaurant, with the facts index.html holds; where the page sits;
// on the menu page every dish; on the home page the questions. Taken from the finished page, so it says what the page says.
const RESTAURANT = JSON.parse(read('index.html').match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
const plain = (html) => decode(norm(html.replace(/<[^>]+>/g, '')));
function structuredData(html, page, lang, t) {
  const { url } = LANGS[lang];
  const here = url + PAGES[page];
  const menuId = `${url}meniu#menu`;
  const { '@context': context, ...facts } = RESTAURANT;
  const p = pinsaPrices(menu);
  const graph = [{
    ...facts,
    '@id': `${SITE}#restaurant`,
    description: t(facts.description),
    ...(p && { priceRange: `${Math.min(p.a, p.c)}–${Math.max(p.b, p.d)} lei` }), // one pinsa
    currenciesAccepted: 'RON',
    hasMap: decode(html.match(/href="(https:\/\/www\.google\.com\/maps\/[^"]+)"/)[1]),
    hasMenu: { '@type': 'Menu', '@id': menuId, url: `${url}meniu` },
    potentialAction: { '@type': 'ReserveAction', target: `${url}#rezervare` },
    brand: { '@type': 'Organization', name: 'Cannoleria', url: 'https://cannoleria.ro/', award: [2023, 2024].map((y) => `RADAR de Media ${y}: ${t('cea mai bună pinsa romana din România')}`) },
    specialOpeningHoursSpecification: CLOSED_DAYS.map((d) => ({ '@type': 'OpeningHoursSpecification', validFrom: d, validThrough: d, opens: '00:00', closes: '00:00' })),
  }];
  const title = plain(html.match(/<title>([\s\S]*?)<\/title>/)[1]);
  if (page === 'index') {
    graph.push({ '@type': 'WebSite', '@id': `${SITE}#website`, name: 'Cannoleria Titulescu', url: SITE, inLanguage: Object.keys(LANGS), publisher: { '@id': `${SITE}#restaurant` } });
    graph.push({ '@type': 'FAQPage', '@id': `${here}#intrebari`, inLanguage: lang, mainEntity: [...html.matchAll(/<details data-faq[^>]*>\s*<summary>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/g)]
      .map(([, q, a]) => ({ '@type': 'Question', name: plain(q), acceptedAnswer: { '@type': 'Answer', text: plain(a) } })) });
  } else {
    graph.push({ '@type': 'BreadcrumbList', itemListElement: [['Cannoleria Titulescu', url], [title.split(' · ')[0], here]].map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) });
  }
  if (page === 'meniu') graph.push({
    '@type': 'Menu', '@id': menuId, name: title, url: here, inLanguage: lang,
    hasMenuSection: menu.chapters.map((c) => ({
      '@type': 'MenuSection', name: t(c.name),
      hasMenuSection: c.sections.map((s) => ({
        '@type': 'MenuSection', name: t(s.title),
        hasMenuItem: s.items.map((i) => ({ '@type': 'MenuItem', name: i[lang]?.name || t(i.name), ...(i.desc && { description: i[lang]?.desc || t(i.desc) }), offers: { '@type': 'Offer', price: i.price, priceCurrency: 'RON' } })),
      })),
    })),
  });
  if (page === 'evenimente') graph.push(...eventNodes(EVENTS, { t, url, restaurant: `${SITE}#restaurant` }));
  const script = `<script type="application/ld+json">\n${JSON.stringify({ '@context': context, '@graph': graph }).replace(/</g, '\\u003c')}\n</script>`; // the restaurant types the dishes: no tag may close the script
  return html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\s*/, '').replace('</head>', () => `${script}\n</head>`);
}

for (const [page, slug] of Object.entries(PAGES)) {
  const source = read(`${page}.html`);
  if (String(cssFiles(source)) !== String(BUNDLE)) throw new Error(`${page}.html links other stylesheets than index.html; the shared styles would not fit it`);
  for (const [lang, { url, locale }] of Object.entries(LANGS)) {
    const dict = lang === 'ro' ? {} : JSON.parse(read(`data/i18n/${lang}.json`));
    const t = (ro) => dict[norm(ro)] ?? ro;
    const others = Object.values(LANGS).map((v) => v.locale).filter((l) => l !== locale);
    const how = { t, locale: locale.replace('_', '-'), asset: (p) => p }; // how the events are written
    let html = source
      .replace('<html lang="ro">', `<html lang="${lang}" data-prerendered="${lang}">`)
      .replace(/<link rel="alternate" hreflang="x-default"[^>]*>/, (m) => `${m}\n  <link rel="canonical" href="${url}${slug}">\n  <meta property="og:url" content="${url}${slug}">`)
      .replace(/<noscript><p class="menu-error">[\s\S]*?<\/noscript>/, staticMenu(t, lang))
      .replace(/data-events="(next|past)"><\/ul>/g, (m, which) => m.replace('><', () => `>${which === 'next' ? eventsHtml(EVENTS, how) : pastHtml(past(ALL_EVENTS, today()), how)}<`))
      .replace(PRICE_ANSWER, t(PRICE_ANSWER).replace(/\{(\w)\}/g, (m, k) => pinsaPrices(menu)[k]))
      .replace(/href="\?lang=(ro|en|it)"/g, (m, l) => `href="/${l === 'ro' ? '' : `${l}/`}${slug}"`)
      .replace(/<meta property="og:locale" content="[^"]*">/, `<meta property="og:locale" content="${locale}">`)
      .replace(/<meta property="og:locale:alternate" content="[^"]*">/g, () => `<meta property="og:locale:alternate" content="${others.shift()}">`)
      .replace(CSS_LINKS, () => `  <style>${STYLES}</style>\n`)
      .replace('<script type="module" src="js/main.js"></script>', (m) => `${m}${PRELOAD}${page === 'meniu' ? '\n  <link rel="preload" href="data/menu.json" as="fetch" crossorigin>' : ''}`); // the book is this page: ask for its dishes at once
    if (lang !== 'ro') html = translate(html, dict);
    html = structuredData(html, page, lang, t);
    if (lang !== 'ro') {
      html = rebase(html);
      mkdirSync(`${DIST}/${lang}`, { recursive: true });
    }
    writeFileSync(`${DIST}/${lang === 'ro' ? '' : `${lang}/`}${page}.html`, html);
  }
}

// The security policy in _headers names each inline script by its fingerprint: a changed script would be blocked for every visitor.
for (const f of readdirSync(DIST, { recursive: true }).filter((n) => n.endsWith('.html'))) {
  for (const [, attrs, code] of read(`${DIST}/${f}`).matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
    if (/\bsrc=|application\/ld\+json/.test(attrs)) continue;
    const hash = `'sha256-${createHash('sha256').update(code).digest('base64')}'`;
    if (!read('_headers').includes(hash)) throw new Error(`${f} has an inline script that _headers does not allow. Add ${hash} to script-src.`);
  }
}

// The sitemap: every page in its three languages, each naming the other two.
const alternates = (slug) => [...Object.entries(LANGS).map(([l, { url }]) => [l, `${url}${slug}`]), ['x-default', `${SITE}${slug}`]]
  .map(([l, href]) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${href}"/>`).join('\n');
writeFileSync(`${DIST}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>
<!-- The legal pages are noindex for now; add them here once their DE CONFIRMAT gaps are filled and noindex is removed. -->
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${Object.values(PAGES).flatMap((slug) => Object.values(LANGS).map(({ url }) => `  <url>\n    <loc>${url}${slug}</loc>\n${alternates(slug)}\n  </url>`)).join('\n')}
</urlset>
`);

// llms.txt: the plain facts and the menu, for assistants that read text files.
const llms = `# Cannoleria Titulescu

> Restaurant italian cu pinsa romana, paste al forno, antipasti, cannoli și gelato, pe Șos. Nicolae Titulescu 92, Sector 1, București. Italian restaurant serving pinsa romana in Bucharest, Sector 1.

- Adresă: Șos. Nicolae Titulescu 92, Sector 1, București 011146
- Program: luni–vineri 10:30–22:00, sâmbătă–duminică 12:30–22:00. Închis: ${CLOSED_DAYS.join(', ')}.
- Rezervări: online, din calendarul de la ${SITE}#rezervare, pentru cel mult 8 persoane, cu confirmare pe email. Grupuri mai mari: WhatsApp sau telefon 0773 957 224.
- Prețuri în lei (RON), cu TVA inclus.

## Pagini

- [Acasă](${SITE}): preparatele preferate, rezervări, întrebări
- [Povestea](${SITE}povestea)
- [Meniu cu prețuri](${SITE}meniu)
- [Evenimente: ${EVENTS.map((e) => e.title + (e.date ? ` (${e.date})` : ', data urmează')).join('; ') || 'mese pentru grupuri'}](${SITE}evenimente)
- [Galerie](${SITE}galerie)
- [Contact și program](${SITE}contact)
- În engleză: ${SITE}en/ și în italiană: ${SITE}it/ (aceleași pagini)

## Meniu

${menu.chapters.map((c) => `### ${c.name}\n\n${c.sections.flatMap((s) => s.items.map((i) => `- ${i.name}: ${i.price} lei${i.desc ? ` (${i.desc})` : ''}`)).join('\n')}`).join('\n\n')}
`;
writeFileSync(`${DIST}/llms.txt`, llms);

console.log(`dist/ ready: ${Object.keys(PAGES).length} pages in ro, en and it, ${rootFiles.length} root files, sitemap.xml, llms.txt, plus assets, css, js, data`);
