# Graph Report - cannoleria-titulescu-web  (2026-12-22)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 458 nodes · 890 edges · 29 communities (20 shown, 9 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 26 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `99a1b9bc`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- assistant-answers.js
- esc
- main.js
- planner.js
- t
- build.mjs
- createConsentManager
- package.json
- i18n.js
- integrations.js
- @playwright/test
- serve.mjs
- Product
- Legal and open-now tests
- menu.spec.js
- planner.spec.js
- ref_node_fs
- seo.spec.js
- Rezervări și meniu: Google Sheets
- SEO după publicare: pașii din afara site-ului
- Cum schimbi meniul de pe site
- menu-sheet.spec.js
- hero.spec.js
- i18n.spec.js
- favorites.spec.js
- sections.spec.js
- assistant.spec.js
- polish.spec.js

## God Nodes (most connected - your core abstractions)
1. `t()` - 57 edges
2. `@playwright/test` - 25 edges
3. `esc()` - 22 edges
4. `loadAnswers()` - 20 edges
5. `createConsentManager()` - 18 edges
6. `initPlanner()` - 17 edges
7. `getMenu()` - 14 edges
8. `initTavolata()` - 14 edges
9. `initFavorites()` - 12 edges
10. `Product` - 12 edges

## Surprising Connections (you probably didn't know these)
- `Languages` --references--> `t()`  [INFERRED]
  AGENTS.md → js/i18n.js
- `The code map (Graphify)` --references--> `breath()`  [INFERRED]
  AGENTS.md → js/main.js
- `structuredData()` --calls--> `eventNodes()`  [EXTRACTED]
  scripts/build.mjs → js/events.js
- `initTavolata()` --indirect_call--> `assetUrl()`  [INFERRED]
  js/tavolata.js → js/config.js
- `calendar()` --indirect_call--> `today()`  [INFERRED]
  js/planner.js → js/events.js

## Import Cycles
- None detected.

## Communities (29 total, 9 thin omitted)

### Community 0 - "assistant-answers.js"
Cohesion: 0.10
Nodes (38): addDays(), cap(), DATE, dayAsked(), dayName(), DOW, EXTRAS, FEAST_DAYS (+30 more)

### Community 1 - "esc"
Cohesion: 0.13
Nodes (33): waUrl(), cache, dishIndex(), getJson(), getMenu(), price(), esc(), eventNodes() (+25 more)

### Community 2 - "main.js"
Cohesion: 0.10
Nodes (22): Languages, Page → section → markup, style, script, The code map (Graphify), Where things are, frameUrl(), initHero(), pickSet(), SETS (+14 more)

### Community 3 - "planner.js"
Cohesion: 0.19
Nodes (27): arrow(), cap(), dayLong(), DOW, EXTRAS, fmt(), HOURS, icsEsc() (+19 more)

### Community 4 - "t"
Cohesion: 0.19
Nodes (22): initAssistant(), ask(), SUGGESTIONS, ASSET_BASE, assetUrl(), CLOSED_DAYS, CONSENT_SERVICES, EMAIL (+14 more)

### Community 5 - "build.mjs"
Cohesion: 0.08
Nodes (29): pinsaPrices(), PRICE_ANSWER, ATTRS, BUNDLE, CLOSED_DAYS, decode(), encode(), EVENTS (+21 more)

### Community 6 - "createConsentManager"
Cohesion: 0.15
Nodes (21): clearStored(), CONSENT_CATEGORIES, CONSENT_MAX_AGE_DAYS, CONSENT_STORAGE_KEY, CONSENT_VERSION, createConsentManager(), acceptAll(), adoptBanner() (+13 more)

### Community 7 - "package.json"
Cohesion: 0.10
Nodes (24): dependencies, @fontsource-variable/bodoni-moda@^5.3.1, @fontsource-variable/hanken-grotesk@^5.3.1, gsap@^3.15.1, description, devDependencies, esbuild@^0.28.2, @playwright/test@^1.66.1 (+16 more)

### Community 8 - "i18n.js"
Cohesion: 0.12
Nodes (20): consentManager, AND, ATTRS, dict, fill(), fromUrl, initLanguage(), initSwitcher() (+12 more)

### Community 9 - "integrations.js"
Cohesion: 0.33
Nodes (12): clearCookiesByPrefix(), applyClarityMasking(), initClarity(), initClarityConsentApiV2(), initGA4(), initGoogleConsentModeV2(), initGoogleMapsFacade(), renderFacade() (+4 more)

### Community 10 - "@playwright/test"
Cohesion: 0.15
Nodes (4): browser, @playwright/test, PAGES, PAGES

### Community 11 - "serve.mjs"
Cohesion: 0.15
Nodes (10): answer(), env, headersFor(), isFile(), kept, port, read(), root (+2 more)

### Community 12 - "Product"
Cohesion: 0.15
Nodes (12): Accessibility & Inclusion, Brand Commitments, Capabilities and Constraints, Evidence on Hand, Operating Context, Platform, Positioning, Product (+4 more)

### Community 15 - "planner.spec.js"
Cohesion: 0.22
Nodes (5): CLOSED_DAYS, nextDay(), pickDay(), toDetails(), ymd()

### Community 16 - "ref_node_fs"
Cohesion: 0.20
Nodes (4): copies, LEGAL, LOCS, SLUGS

### Community 17 - "seo.spec.js"
Cohesion: 0.20
Nodes (6): dict, ITEMS, LOCS, menu, MENU_PAGES, PAGES

### Community 18 - "Rezervări și meniu: Google Sheets"
Cohesion: 0.22
Nodes (8): Când se schimbă ceva, Datele personale, De verificat după instalare, Instalare (o singură dată, cam 10 minute), Limite de știut, Meniul din Google Sheets (o singură dată, cam 5 minute), Rezervări și meniu: Google Sheets, Siguranța datelor

### Community 19 - "SEO după publicare: pașii din afara site-ului"
Cohesion: 0.29
Nodes (6): Ce ar mai ajuta pe site, Punctul de plecare (22 decembrie 2026), SEO după publicare: pașii din afara site-ului, În fiecare lună, În prima săptămână, În ziua publicării

### Community 20 - "Cum schimbi meniul de pe site"
Cohesion: 0.33
Nodes (5): Ce faci cel mai des, Cum schimbi meniul de pe site, Cum știi că e bine, De ținut minte, Engleza și italiana

### Community 21 - "menu-sheet.spec.js"
Cohesion: 0.09
Nodes (13): ctx, good, message, NOW, changed(), items(), LOOKS, looks() (+5 more)

## Knowledge Gaps
- **9 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `t()` connect `t` to `assistant-answers.js`, `esc`, `main.js`, `planner.js`, `build.mjs`, `createConsentManager`, `i18n.js`, `integrations.js`?**
  _High betweenness centrality (0.393) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `t()` (e.g. with `Languages` and `build.mjs`) actually correct?**
  _`t()` has 2 INFERRED edges - model-reasoned connections that need verification._
- **Should `assistant-answers.js` be split into smaller, more focused modules?**
  _Cohesion score 0.1 - nodes in this community are weakly interconnected._
- **Why does `@playwright/test` connect `@playwright/test` to `esc`, `package.json`, `Legal and open-now tests`, `menu.spec.js`, `planner.spec.js`, `ref_node_fs`, `seo.spec.js`, `menu-sheet.spec.js`, `hero.spec.js`, `i18n.spec.js`, `favorites.spec.js`, `sections.spec.js`, `assistant.spec.js`, `polish.spec.js`, `contact.spec.js`?**
  _High betweenness centrality (0.188) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `loadAnswers()` (e.g. with `dayName()` and `near()`) actually correct?**
  _`loadAnswers()` has 2 INFERRED edges - model-reasoned connections that need verification._
- **Should `esc` be split into smaller, more focused modules?**
  _Cohesion score 0.13333333333333333 - nodes in this community are weakly interconnected._
- **Why does `esbuild` connect `package.json` to `build.mjs`?**
  _High betweenness centrality (0.057) - this node is a cross-community bridge._