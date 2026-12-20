# Where things are

Read this first, then `graphify-out/GRAPH_REPORT.md` (the code map). Open a file only once the map has told you which one.

Static site, no build step: `index.html` + `css/` + ES modules in `js/` + content in `data/`. Product, voice and rules: `PRODUCT.md`.

## Page section → markup, style, script

| Section (`index.html` id) | CSS | JS | Data |
|---|---|---|---|
| header, side menu, language switcher | `css/nav.css` | `js/nav.js`, `js/i18n.js` | `data/i18n/*.json` |
| `#hero` scroll-scrubbed film | `css/hero.css` | `js/hero.js` | |
| `#preferate` favourites turntable | `css/more.css` (I preferiti) | `js/favorites.js` | `data/favorites.json` |
| `#povestea` story, price ticker | `css/more.css` | `js/motion.js`, `js/tavolata.js` | `data/menu.json` |
| `#meniu` 3D menu book | `css/sections.css` | `js/menu.js` | `data/menu.json` |
| `#gusto` "what to order" picker | `css/more.css` (Cosa ti va?) | `js/taste.js` | `data/taste.json` |
| `#evenimente` group tables, events | `css/more.css` (Tavolata) | `js/tavolata.js` | `data/events.json` |
| `#galerie` sideways gallery | `css/more.css` | `js/motion.js` | |
| `#rezervare` table planner (WhatsApp request) | `css/more.css` (Prenota) | `js/planner.js` | |
| `#intrebari` FAQ, `#contact` footer, phone action bar | `css/more.css`, `css/nav.css` | | |

Site assistant (no AI, answers from the FAQ `[data-faq]` and `data/menu.json`): `js/assistant.js`, tests `tests/assistant.spec.js`. Open/closed line from the published hours: `js/open-now.js`. Footer map is a static OpenStreetMap image `assets/img/harta/` (no Google embed; links open Google Maps directions). Cookie banner on the home page: `js/main.js` mounts `js/consent.js`; tests `tests/consent.spec.js`.

Legal pages (written by the owner, not generated: edit only on request; one HTML file each at the root: `informatii-juridice`, `politica-de-confidentialitate`, `politica-de-cookies`, `termeni-si-conditii`, `politica-de-rezervari`, `accesibilitate`): style `css/legal.css`, start-up `js/legal.js`, cookie consent `js/consent.js` + `css/consent.css`, third-party scripts that wait for consent `js/integrations.js`. Tests: `tests/legal.spec.js`. At the moment only the legal pages load the consent scripts; `index.html` does not.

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
- Closed days (holidays from the Google Maps listing) live in `CLOSED_DAYS` in `js/config.js`; the open-now line and the reservation calendar both read it. Cookie consent expires after `CONSENT_MAX_AGE_DAYS` (182) in `js/consent.js`, as the privacy policy states.

- Publishing: `npm run build` makes `dist/` (pages, assets, css, js, data, `_headers`) for Cloudflare Pages; `SITE_DIR=dist npx playwright test` checks that folder.
