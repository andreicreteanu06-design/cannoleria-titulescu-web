# Graph Report - cannoleria-titulescu-web  (2026-12-20)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 218 nodes · 456 edges · 11 communities (10 shown, 1 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 14 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `b2c7c2ff`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Menu data, config and dish sections (data.js, favorites, taste, tavolata, hero)
- Playwright tests and tooling
- Start-up, language, nav, scroll motion, legal pages (main.js, i18n.js)
- Cookie consent (consent.js)
- Table planner (planner.js)
- npm package and dependencies
- Third-party integrations behind consent (integrations.js)
- Product brief (PRODUCT.md)
- 3D menu book (menu.js)
- Menu book tests (menu.spec.js)
- Agent guide (AGENTS.md)

## God Nodes (most connected - your core abstractions)
1. `t()` - 43 edges
2. `createConsentManager()` - 18 edges
3. `initPlanner()` - 15 edges
4. `esc()` - 13 edges
5. `getMenu()` - 12 edges
6. `initFavorites()` - 12 edges
7. `Product` - 12 edges
8. `waUrl()` - 10 edges
9. `initTaste()` - 10 edges
10. `commit()` - 9 edges

## Surprising Connections (you probably didn't know these)
- `Languages` --references--> `t()`  [INFERRED]
  AGENTS.md → js/i18n.js
- `place()` --calls--> `t()`  [EXTRACTED]
  js/favorites.js → js/i18n.js
- `coverHtml()` --calls--> `assetUrl()`  [EXTRACTED]
  js/menu.js → js/config.js
- `initPlanner()` --calls--> `waUrl()`  [EXTRACTED]
  js/planner.js → js/config.js
- `sent()` --calls--> `waUrl()`  [EXTRACTED]
  js/planner.js → js/config.js

## Import Cycles
- None detected.

## Communities (11 total, 1 thin omitted)

### Community 0 - "Menu data, config and dish sections (data.js, favorites, taste, tavolata, hero)"
Cohesion: 0.17
Nodes (25): ASSET_BASE, assetUrl(), CONSENT_SERVICES, MENU_URL, waUrl(), cache, dishIndex(), esc() (+17 more)

### Community 1 - "Playwright tests and tooling"
Cohesion: 0.06
Nodes (13): browser, @playwright/test, copies, ITEMS, menu, STAGES, FORBIDDEN_TRACKERS, LEGAL_PAGES (+5 more)

### Community 2 - "Start-up, language, nav, scroll motion, legal pages (main.js, i18n.js)"
Cohesion: 0.11
Nodes (22): AND, ATTRS, dict, fill(), fromUrl, initLanguage(), initSwitcher(), lang (+14 more)

### Community 3 - "Cookie consent (consent.js)"
Cohesion: 0.15
Nodes (21): clearStored(), CONSENT_CATEGORIES, CONSENT_STORAGE_KEY, CONSENT_VERSION, consentManager, createConsentManager(), acceptAll(), buildBanner() (+13 more)

### Community 4 - "Table planner (planner.js)"
Cohesion: 0.21
Nodes (23): locale, arrow(), cap(), dayLong(), DOW, fmt(), HOURS, initPlanner() (+15 more)

### Community 5 - "npm package and dependencies"
Cohesion: 0.12
Nodes (19): dependencies, @fontsource-variable/bodoni-moda@^5.3.1, @fontsource-variable/hanken-grotesk@^5.3.1, gsap@^3.15.1, description, devDependencies, @playwright/test@^1.66.1, serve@^14.2.8 (+11 more)

### Community 6 - "Third-party integrations behind consent (integrations.js)"
Cohesion: 0.33
Nodes (12): clearCookiesByPrefix(), applyClarityMasking(), initClarity(), initClarityConsentApiV2(), initGA4(), initGoogleConsentModeV2(), initGoogleMapsFacade(), renderFacade() (+4 more)

### Community 7 - "Product brief (PRODUCT.md)"
Cohesion: 0.15
Nodes (12): Accessibility & Inclusion, Brand Commitments, Capabilities and Constraints, Evidence on Hand, Operating Context, Platform, Positioning, Product (+4 more)

### Community 8 - "3D menu book (menu.js)"
Cohesion: 0.47
Nodes (11): whatsappUrl(), t(), backHtml(), blocks(), coverHtml(), dish(), esc(), initMenu() (+3 more)

### Community 10 - "Agent guide (AGENTS.md)"
Cohesion: 0.40
Nodes (4): Languages, Page section → markup, style, script, The code map (Graphify), Where things are

## Knowledge Gaps
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `t()` connect `3D menu book (menu.js)` to `Menu data, config and dish sections (data.js, favorites, taste, tavolata, hero)`, `Start-up, language, nav, scroll motion, legal pages (main.js, i18n.js)`, `Cookie consent (consent.js)`, `Table planner (planner.js)`, `Third-party integrations behind consent (integrations.js)`, `Agent guide (AGENTS.md)`?**
  _High betweenness centrality (0.197) - this node is a cross-community bridge._
- **Are the 9 inferred relationships involving `createConsentManager()` (e.g. with `acceptAll()` and `destroy()`) actually correct?**
  _`createConsentManager()` has 9 INFERRED edges - model-reasoned connections that need verification._
- **Should `Playwright tests and tooling` be split into smaller, more focused modules?**
  _Cohesion score 0.06031746031746032 - nodes in this community are weakly interconnected._
- **Why does `@playwright/test` connect `Playwright tests and tooling` to `npm package and dependencies`, `Menu book tests (menu.spec.js)`?**
  _High betweenness centrality (0.066) - this node is a cross-community bridge._
- **Should `Start-up, language, nav, scroll motion, legal pages (main.js, i18n.js)` be split into smaller, more focused modules?**
  _Cohesion score 0.11375661375661375 - nodes in this community are weakly interconnected._
- **Why does `createConsentManager()` connect `Cookie consent (consent.js)` to `3D menu book (menu.js)`?**
  _High betweenness centrality (0.057) - this node is a cross-community bridge._
- **Should `npm package and dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.12105263157894737 - nodes in this community are weakly interconnected._