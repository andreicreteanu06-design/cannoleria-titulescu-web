# Where things are

Read this first, then `graphify-out/GRAPH_REPORT.md` (the code map). Open a file only once the map has told you which one.

Static site, no build step: six pages, one per menu-bar link (`index.html`, `povestea.html`, `meniu.html`, `evenimente.html`, `galerie.html`, `contact.html`, served without `.html`) + `css/` + ES modules in `js/` + content in `data/`. Header, side menu, short footer and phone bar are the same markup on every page: change them on all six. `js/main.js` starts only the parts a page holds. Product, voice and rules: `PRODUCT.md`.

## Page → section → markup, style, script

| Page / section id | CSS | JS | Data |
|---|---|---|---|
| every page: header, side menu, language switcher, short footer (legal links, cookies, ANPC SAL) | `css/nav.css`, `css/more.css` | `js/nav.js`, `js/i18n.js` | `data/i18n/*.json` |
| `index` `#hero` scroll-driven film, drawn from frames in `assets/img/hero-frames/` (cut from the 4K file, which stays out of the build, cleaned with Real-ESRGAN; the film grain is drawn by `js/hero.js`) | `css/hero.css` | `js/hero.js` | |
| `index` `#preferate` favourites turntable | `css/more.css` (I preferiti) | `js/favorites.js` | `data/favorites.json` |
| `index` also shows `#meniu` (the book, without the static price list) and `#galerie` before the booking | as on their pages | | |
| `index` `#rezervare` planner, Calendly layout: booking to the Google Apps Script web app in `data-booking-url` (writes the Sheet, emails the guest; `google-apps-script/`, setup in its `CITESTE-MA.md`), WhatsApp as the direct line; `#intrebari` FAQ (last) | `css/more.css` | `js/planner.js` | |
| `povestea` `#povestea` story, price ticker | `css/more.css` | `js/motion.js`, `js/tavolata.js` | `data/menu.json` |
| `meniu` `#meniu` 3D menu book | `css/sections.css` | `js/menu.js` | `data/menu.json` |
| `meniu` `#gusto` taste picker: tastes read off each dish's ingredients | `css/more.css` (Cosa ti va?) | `js/taste.js` | `data/menu.json` |
| `evenimente` `#evenimente` the restaurant's events, `#viitoare` and `#trecute` side by side, `#grupuri` the guest's own event | `css/more.css` (Evenimente, Tavolata) | `js/events.js`, `js/tavolata.js` | `data/events.json` |
| `galerie` `#galerie` the restaurant's own photos | `css/more.css` (Galerie) | | `assets/img/galerie/` |
| `contact` `#contact` address, hours, map, phone | `css/sections.css`, `css/more.css` | `js/open-now.js` | |

Site assistant (no AI, no server): the window is `js/assistant.js`, the rules and answers are `js/assistant-answers.js` (loaded when the window first opens). It reads `data/menu.json`, `data/favorites.json`, `CLOSED_DAYS` and the hours; what the site does not say (parking, delivery, cards, terrace) is in `UNSAID` and is sent to the restaurant. When the owner confirms one of those facts, take it out of `UNSAID` and give it its own answer. Tests: the `CASES` table in `tests/assistant.spec.js`, one line per question with what the answer must and must never say. Open/closed line from the published hours: `js/open-now.js`. Footer map is a static OpenStreetMap image `assets/img/harta/` (no Google embed; links open Google Maps directions). Cookie banner on the home page: `js/main.js` mounts `js/consent.js`; tests `tests/consent.spec.js`.

Legal pages (the owner's documents: edit only on request; they describe what the forms and the booking script do, so a change there needs one here, checked by `tests/legal.spec.js`; one HTML file each at the root: `informatii-juridice`, `politica-de-cookies`, `termeni-si-conditii`, `politica-de-rezervari`, `accesibilitate`). The owner withdrew the privacy policy on 2026-12-23: the text waits in `docs/politica-de-confidentialitate.html` (the build does not publish `docs/`); to bring it back, revert that commit. The rest: style `css/legal.css`, start-up `js/legal.js`, cookie consent `js/consent.js` + `css/consent.css`, third-party scripts that wait for consent `js/integrations.js`. Tests: `tests/legal.spec.js`. At the moment only the legal pages load the consent scripts; `index.html` does not.

The menu comes from the restaurant's Google Sheet, tab "Meniu" (`google-apps-script/Meniu.gs`: makes the tab, says next to each row whether it is on the site, translates new ingredients, answers `doGet`; the owner's guide is `GHID-MENIU.md`). `scripts/menu-worker.mjs`, copied by the build to `dist/_worker.js`, runs on Cloudflare for `/data/menu.json` only: it puts the Sheet's dishes into the chapters, sections and allergens of `data/menu.json`, asks Google at most once a minute, and falls back to the last good menu, then to the file. The site always fetches `data/menu.json` and cannot tell the difference. A new section goes in both `data/menu.json` and `MENU_SECTIONS`. No price or dish may be written by hand in a page: the FAQ price comes from `js/pinsa-prices.js`. `data/menu.json` in the repo is the fallback and what the tests read; `npm run build:live` puts the Sheet's menu in `dist/`. Tests: `tests/menu-sheet.spec.js`.

Shared: tokens `css/tokens.css`, buttons and grounds `css/base.css`, config and WhatsApp links `js/config.js`, JSON loading `js/data.js`, start-up order `js/main.js`. Tests: `tests/*.spec.js` (Playwright, `npx playwright test`, one run at a time).

## Languages

Romanian is the source text in the HTML and data. `js/i18n.js` translates at load from `data/i18n/{en,it}.json`, keyed by the Romanian text; scripts call `t()`. Anything under `lang="it"` stays Italian. A missing translation shows up in `window.__i18nMissing` and fails `tests/i18n.spec.js`.

## The code map (Graphify)

Built offline from the JavaScript (tree-sitter, no model, no API key). CSS and HTML are not in it: use the table above for those.

```
graphify def initPlanner          # where a function is defined
graphify callers t                # who calls it
graphify query "how is the WhatsApp message built" --budget 800
graphify explain "getMenu()"
```

Open `graphify-out/graph.html` in a browser for the picture. Refresh after code changes:

```
graphify update . --no-cluster --force
graphify cluster-only . --no-label
```

If the groups shift, Graphify names them after a file (`main.js`, `t`): rename them in `graphify-out/.graphify_labels.json` and run `cluster-only` again. `--no-label` matters: without it Graphify may name the groups with an AI model and spend credits. `.graphifyignore` keeps the minified GSAP files and the translation text out of the map.

- Legal pages: the Romanian `<article class="legal-doc">` is the binding text. Each page also carries `<template data-legal-lang="en">` and `"it"` translations that `js/legal.js` swaps in. When the owner changes the Romanian text, update both templates too; `tests/legal.spec.js` checks they keep the same section ids, links, numbers and open gaps.
- Closed days (holidays from the Google Maps listing) live in `CLOSED_DAYS` in `js/config.js`; the open-now line and the reservation calendar both read it. Cookie consent expires after `CONSENT_MAX_AGE_DAYS` (182) in `js/consent.js`, as the withdrawn privacy policy in `docs/` states.

- Publishing: `npm run build:live` (or `npm run build`, with the menu from the repo) makes `dist/` (pages, assets, css, js, data, `_headers`) for Cloudflare Pages; `SITE_DIR=dist npx playwright test` checks that folder.
- Security: `_headers` holds the Content-Security-Policy (only the site's own files run; the forms may reach `script.google.com`). A new outside service, or an edited inline script, needs its line there; the build stops on an inline script it does not know. The tests get the same headers from `scripts/serve.mjs`. The booking script (`google-apps-script/Rezervari.gs`) trusts nothing it receives: abuse tests in `tests/booking-script.spec.js`, header and injection tests in `tests/headers.spec.js`. A change to the script reaches guests only after the owner deploys a new version.
- The build also writes every page per language (`/meniu`, `/en/meniu`, `/it/meniu`, translated from `data/i18n`, marked `data-prerendered`; links between pages stay in their language folder), the sitemap, the whole menu with prices as plain HTML in the menu stage (the book replaces it), the JSON-LD (one graph per page, from the restaurant facts in `index.html`: the restaurant everywhere, every dish on the menu page, the FAQ on the home page, breadcrumbs on the rest) and `llms.txt`. Search engines and AI assistants that run no JavaScript read those. Keep runtime paths page-relative to `js/` (`new URL('../…', import.meta.url)`), never to the page, or `/en/` breaks. `tests/seo.spec.js` checks all of it.
- Speed, built pages only: the shared CSS sits inside each page, `js/main.js` and its imports are one file (esbuild), and nothing runs before the first paint (`js/main.js` waits a frame, then loads GSAP). Keep new start-up work in small steps with `breath()`. The small photos in `assets/img/galerie/deck` need `-240` and `-360` copies.
- A new event: add it to `data/events.json` (the note in the file explains each field) and build again. Its own landing page: `<name>.html` in the root, its name added to `PAGES` in `scripts/build.mjs`, and `"page": "<name>"` on the event, which turns on the button. Dated ones also go out as Event data for Google; after its day an event moves to the past column on its own.
- Home page start: `.hero-track` (CSS) holds the film's scroll room and the hero is sticky, GSAP does not pin. GSAP and the film's frames start with the visitor's first move (`js/main.js`), only every 16th frame is fetched before that. The favourites and the calendar are built about a screen before they show; the CSS keeps their room, so keep `min-height` in step with the calendar's real height.
- Off-site SEO steps after launch: `docs/SEO-DUPA-PUBLICARE.md`.

- Tests never book for real: every test that submits the planner routes `script.google.com` to a stub or aborts it. The Apps Script rules are checked in Node (`tests/booking-script.spec.js`); its hours, closed days and limits mirror `js/planner.js` and `js/config.js`.
