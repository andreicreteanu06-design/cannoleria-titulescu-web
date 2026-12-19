# Graph Report - cannoleria-titulescu-web  (2026-12-19)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 166 nodes · 352 edges · 9 communities
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 4 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `ea7955c5`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Menu data and dish sections (data.js, favorites, taste, tavolata)
- Playwright tests and tooling
- Table planner (planner.js)
- npm package and dependencies
- Page shell: config, hero film, scroll motion, nav
- Language switcher and translation (i18n.js)
- Product brief (PRODUCT.md)
- 3D menu book (menu.js)
- Section tests (sections.spec.js)

## God Nodes (most connected - your core abstractions)
1. `t()` - 35 edges
2. `initPlanner()` - 15 edges
3. `esc()` - 13 edges
4. `getMenu()` - 12 edges
5. `initFavorites()` - 12 edges
6. `Product` - 12 edges
7. `waUrl()` - 10 edges
8. `initTaste()` - 10 edges
9. `slots()` - 9 edges
10. `getJson()` - 8 edges

## Surprising Connections (you probably didn't know these)
- `place()` --calls--> `t()`  [EXTRACTED]
  js/favorites.js → js/i18n.js
- `initPlanner()` --calls--> `waUrl()`  [EXTRACTED]
  js/planner.js → js/config.js
- `sent()` --calls--> `waUrl()`  [EXTRACTED]
  js/planner.js → js/config.js
- `initPlanner()` --calls--> `esc()`  [EXTRACTED]
  js/planner.js → js/data.js
- `details()` --calls--> `esc()`  [EXTRACTED]
  js/planner.js → js/data.js

## Import Cycles
- None detected.

## Communities (9 total, 0 thin omitted)

### Community 0 - "Menu data and dish sections (data.js, favorites, taste, tavolata)"
Cohesion: 0.24
Nodes (19): waUrl(), cache, dishIndex(), esc(), getJson(), getMenu(), price(), initFavorites() (+11 more)

### Community 1 - "Playwright tests and tooling"
Cohesion: 0.07
Nodes (8): browser, @playwright/test, copies, ITEMS, menu, STAGES, book(), overflowing()

### Community 2 - "Table planner (planner.js)"
Cohesion: 0.23
Nodes (22): arrow(), cap(), dayLong(), DOW, fmt(), HOURS, initPlanner(), calendar() (+14 more)

### Community 3 - "npm package and dependencies"
Cohesion: 0.12
Nodes (19): dependencies, @fontsource-variable/bodoni-moda@^5.3.1, @fontsource-variable/hanken-grotesk@^5.3.1, gsap@^3.15.1, description, devDependencies, @playwright/test@^1.66.1, serve@^14.2.8 (+11 more)

### Community 4 - "Page shell: config, hero film, scroll motion, nav"
Cohesion: 0.18
Nodes (12): ASSET_BASE, assetUrl(), MENU_URL, initHero(), STARTS, filled, initMotion(), splitWords() (+4 more)

### Community 5 - "Language switcher and translation (i18n.js)"
Cohesion: 0.17
Nodes (14): AND, ATTRS, dict, fill(), fromUrl, initLanguage(), initSwitcher(), lang (+6 more)

### Community 6 - "Product brief (PRODUCT.md)"
Cohesion: 0.15
Nodes (12): Accessibility & Inclusion, Brand Commitments, Capabilities and Constraints, Evidence on Hand, Operating Context, Platform, Positioning, Product (+4 more)

### Community 7 - "3D menu book (menu.js)"
Cohesion: 0.47
Nodes (11): whatsappUrl(), t(), backHtml(), blocks(), coverHtml(), dish(), esc(), initMenu() (+3 more)

### Community 8 - "Section tests (sections.spec.js)"
Cohesion: 0.22
Nodes (5): menu, MENU_NAMES, nextDay(), taste, ymd()

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `@playwright/test` connect `Playwright tests and tooling` to `npm package and dependencies`, `Section tests (sections.spec.js)`?**
  _High betweenness centrality (0.092) - this node is a cross-community bridge._
- **Should `Playwright tests and tooling` be split into smaller, more focused modules?**
  _Cohesion score 0.06854838709677419 - nodes in this community are weakly interconnected._
- **Why does `t()` connect `3D menu book (menu.js)` to `Menu data and dish sections (data.js, favorites, taste, tavolata)`, `Table planner (planner.js)`, `Page shell: config, hero film, scroll motion, nav`, `Language switcher and translation (i18n.js)`?**
  _High betweenness centrality (0.082) - this node is a cross-community bridge._
- **Should `npm package and dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.12105263157894737 - nodes in this community are weakly interconnected._
- **Why does `initPlanner()` connect `Table planner (planner.js)` to `Menu data and dish sections (data.js, favorites, taste, tavolata)`, `Page shell: config, hero film, scroll motion, nav`, `3D menu book (menu.js)`?**
  _High betweenness centrality (0.016) - this node is a cross-community bridge._