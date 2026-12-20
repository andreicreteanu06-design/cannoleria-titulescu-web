# Graph Report - cannoleria-titulescu-web  (2026-12-20)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 245 nodes · 520 edges · 11 communities
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 14 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `5c26f078`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Menu data, config, dish sections and site assistant (data.js, favorites, taste, tavolata, hero, assistant.js)
- Playwright tests and tooling
- Start-up, language, nav, motion, open-now, legal pages (main.js, i18n.js, open-now.js)
- Table planner and reservation questions (planner.js)
- Cookie consent (consent.js)
- npm package and dependencies
- Third-party integrations behind consent (integrations.js)
- Product brief (PRODUCT.md)
- 3D menu book (menu.js)
- Section tests (sections.spec.js)
- Agent guide (AGENTS.md)

## God Nodes (most connected - your core abstractions)
1. `t()` - 50 edges
2. `createConsentManager()` - 18 edges
3. `esc()` - 16 edges
4. `initPlanner()` - 16 edges
5. `getMenu()` - 14 edges
6. `initFavorites()` - 12 edges
7. `@playwright/test` - 12 edges
8. `Product` - 12 edges
9. `initAssistant()` - 11 edges
10. `waUrl()` - 10 edges

## Surprising Connections (you probably didn't know these)
- `Languages` --references--> `t()`  [INFERRED]
  AGENTS.md → js/i18n.js
- `place()` --calls--> `t()`  [EXTRACTED]
  js/favorites.js → js/i18n.js
- `initAssistant()` --calls--> `whatsappUrl()`  [EXTRACTED]
  js/assistant.js → js/config.js
- `initAssistant()` --calls--> `t()`  [EXTRACTED]
  js/assistant.js → js/i18n.js
- `answer()` --calls--> `t()`  [EXTRACTED]
  js/assistant.js → js/i18n.js

## Import Cycles
- None detected.

## Communities (11 total, 0 thin omitted)

### Community 0 - "Menu data, config, dish sections and site assistant (data.js, favorites, taste, tavolata, hero, assistant.js)"
Cohesion: 0.12
Nodes (34): fold(), initAssistant(), answer(), ask(), dishList(), INTENTS, STOP, SUGGESTIONS (+26 more)

### Community 1 - "Playwright tests and tooling"
Cohesion: 0.05
Nodes (10): browser, @playwright/test, copies, ITEMS, menu, STAGES, FORBIDDEN_TRACKERS, LEGAL_PAGES (+2 more)

### Community 2 - "Start-up, language, nav, motion, open-now, legal pages (main.js, i18n.js, open-now.js)"
Cohesion: 0.09
Nodes (30): consentManager, AND, ATTRS, dict, fill(), fromUrl, initLanguage(), initSwitcher() (+22 more)

### Community 3 - "Table planner and reservation questions (planner.js)"
Cohesion: 0.21
Nodes (26): t(), arrow(), cap(), dayLong(), DOW, EXTRAS, fmt(), HOURS (+18 more)

### Community 4 - "Cookie consent (consent.js)"
Cohesion: 0.16
Nodes (20): clearStored(), CONSENT_CATEGORIES, CONSENT_STORAGE_KEY, CONSENT_VERSION, createConsentManager(), acceptAll(), buildBanner(), buildDialog() (+12 more)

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
Cohesion: 0.42
Nodes (10): whatsappUrl(), backHtml(), blocks(), coverHtml(), dish(), esc(), initMenu(), build() (+2 more)

### Community 9 - "Section tests (sections.spec.js)"
Cohesion: 0.22
Nodes (5): menu, MENU_NAMES, nextDay(), taste, ymd()

### Community 10 - "Agent guide (AGENTS.md)"
Cohesion: 0.40
Nodes (4): Languages, Page section → markup, style, script, The code map (Graphify), Where things are

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `t()` connect `Table planner and reservation questions (planner.js)` to `Menu data, config, dish sections and site assistant (data.js, favorites, taste, tavolata, hero, assistant.js)`, `Start-up, language, nav, motion, open-now, legal pages (main.js, i18n.js, open-now.js)`, `Cookie consent (consent.js)`, `Third-party integrations behind consent (integrations.js)`, `3D menu book (menu.js)`, `Agent guide (AGENTS.md)`?**
  _High betweenness centrality (0.197) - this node is a cross-community bridge._
- **Are the 9 inferred relationships involving `createConsentManager()` (e.g. with `acceptAll()` and `destroy()`) actually correct?**
  _`createConsentManager()` has 9 INFERRED edges - model-reasoned connections that need verification._
- **Should `Menu data, config, dish sections and site assistant (data.js, favorites, taste, tavolata, hero, assistant.js)` be split into smaller, more focused modules?**
  _Cohesion score 0.12439024390243902 - nodes in this community are weakly interconnected._
- **Why does `@playwright/test` connect `Playwright tests and tooling` to `npm package and dependencies`, `Section tests (sections.spec.js)`?**
  _High betweenness centrality (0.068) - this node is a cross-community bridge._
- **Should `Playwright tests and tooling` be split into smaller, more focused modules?**
  _Cohesion score 0.049682875264270614 - nodes in this community are weakly interconnected._
- **Why does `createConsentManager()` connect `Cookie consent (consent.js)` to `Table planner and reservation questions (planner.js)`?**
  _High betweenness centrality (0.052) - this node is a cross-community bridge._
- **Should `Start-up, language, nav, motion, open-now, legal pages (main.js, i18n.js, open-now.js)` be split into smaller, more focused modules?**
  _Cohesion score 0.08858858858858859 - nodes in this community are weakly interconnected._