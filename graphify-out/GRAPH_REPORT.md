# Graph Report - cannoleria-titulescu-web  (2026-12-20)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 256 nodes · 539 edges · 17 communities (13 shown, 4 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 14 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `d6dea2b5`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Site assistant and menu answers (assistant.js)
- Favourites tests and vendor script
- Start-up, language and legal-page translations (main.js, i18n.js, legal.js)
- Table planner, calendar and closed days (planner.js)
- Cookie consent and 6-month renewal (consent.js)
- Config, menu data and hero (config.js, data.js, hero.js)
- npm package and dependencies
- Third-party integrations behind consent (integrations.js)
- Product brief (PRODUCT.md)
- Open now and holiday closures (open-now.js)
- Playwright config and assistant tests
- 3D menu book tests (menu.spec.js)
- Section tests (sections.spec.js)
- Legal and open-now tests
- Agent guide (AGENTS.md)
- Hero tests (hero.spec.js)

## God Nodes (most connected - your core abstractions)
1. `t()` - 50 edges
2. `createConsentManager()` - 18 edges
3. `esc()` - 16 edges
4. `initPlanner()` - 16 edges
5. `getMenu()` - 14 edges
6. `@playwright/test` - 13 edges
7. `initFavorites()` - 12 edges
8. `Product` - 12 edges
9. `initAssistant()` - 11 edges
10. `waUrl()` - 10 edges

## Surprising Connections (you probably didn't know these)
- `Languages` --references--> `t()`  [INFERRED]
  AGENTS.md → js/i18n.js
- `initAssistant()` --calls--> `whatsappUrl()`  [EXTRACTED]
  js/assistant.js → js/config.js
- `initAssistant()` --calls--> `t()`  [EXTRACTED]
  js/assistant.js → js/i18n.js
- `answer()` --calls--> `t()`  [EXTRACTED]
  js/assistant.js → js/i18n.js
- `dishList()` --calls--> `t()`  [EXTRACTED]
  js/assistant.js → js/i18n.js

## Import Cycles
- None detected.

## Communities (17 total, 4 thin omitted)

### Community 0 - "Site assistant and menu answers (assistant.js)"
Cohesion: 0.17
Nodes (27): fold(), initAssistant(), answer(), ask(), dishList(), INTENTS, STOP, SUGGESTIONS (+19 more)

### Community 1 - "Favourites tests and vendor script"
Cohesion: 0.25
Nodes (3): copies, ITEMS, menu

### Community 2 - "Start-up, language and legal-page translations (main.js, i18n.js, legal.js)"
Cohesion: 0.10
Nodes (25): consentManager, AND, ATTRS, dict, fill(), fromUrl, initLanguage(), initSwitcher() (+17 more)

### Community 3 - "Table planner, calendar and closed days (planner.js)"
Cohesion: 0.19
Nodes (27): place(), t(), arrow(), cap(), dayLong(), DOW, EXTRAS, fmt() (+19 more)

### Community 4 - "Cookie consent and 6-month renewal (consent.js)"
Cohesion: 0.15
Nodes (21): clearStored(), CONSENT_CATEGORIES, CONSENT_MAX_AGE_DAYS, CONSENT_STORAGE_KEY, CONSENT_VERSION, createConsentManager(), acceptAll(), buildBanner() (+13 more)

### Community 5 - "Config, menu data and hero (config.js, data.js, hero.js)"
Cohesion: 0.19
Nodes (17): ASSET_BASE, assetUrl(), CLOSED_DAYS, CONSENT_SERVICES, MENU_URL, whatsappUrl(), initHero(), STARTS (+9 more)

### Community 6 - "npm package and dependencies"
Cohesion: 0.12
Nodes (19): dependencies, @fontsource-variable/bodoni-moda@^5.3.1, @fontsource-variable/hanken-grotesk@^5.3.1, gsap@^3.15.1, description, devDependencies, @playwright/test@^1.66.1, serve@^14.2.8 (+11 more)

### Community 7 - "Third-party integrations behind consent (integrations.js)"
Cohesion: 0.33
Nodes (12): clearCookiesByPrefix(), applyClarityMasking(), initClarity(), initClarityConsentApiV2(), initGA4(), initGoogleConsentModeV2(), initGoogleMapsFacade(), renderFacade() (+4 more)

### Community 8 - "Product brief (PRODUCT.md)"
Cohesion: 0.15
Nodes (12): Accessibility & Inclusion, Brand Commitments, Capabilities and Constraints, Evidence on Hand, Operating Context, Platform, Positioning, Product (+4 more)

### Community 9 - "Open now and holiday closures (open-now.js)"
Cohesion: 0.33
Nodes (10): locale, bucharest(), closed(), dowOf(), HOURS, hoursFor(), initOpenNow(), openStatus() (+2 more)

### Community 10 - "Playwright config and assistant tests"
Cohesion: 0.18
Nodes (3): browser, @playwright/test, LEGAL

### Community 12 - "Section tests (sections.spec.js)"
Cohesion: 0.20
Nodes (6): CLOSED_DAYS, menu, MENU_NAMES, nextDay(), taste, ymd()

### Community 14 - "Agent guide (AGENTS.md)"
Cohesion: 0.40
Nodes (4): Languages, Page section → markup, style, script, The code map (Graphify), Where things are

## Knowledge Gaps
- **4 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `t()` connect `Table planner, calendar and closed days (planner.js)` to `Site assistant and menu answers (assistant.js)`, `Start-up, language and legal-page translations (main.js, i18n.js, legal.js)`, `Cookie consent and 6-month renewal (consent.js)`, `Config, menu data and hero (config.js, data.js, hero.js)`, `Third-party integrations behind consent (integrations.js)`, `Open now and holiday closures (open-now.js)`, `Agent guide (AGENTS.md)`?**
  _High betweenness centrality (0.191) - this node is a cross-community bridge._
- **Are the 9 inferred relationships involving `createConsentManager()` (e.g. with `acceptAll()` and `destroy()`) actually correct?**
  _`createConsentManager()` has 9 INFERRED edges - model-reasoned connections that need verification._
- **Should `Start-up, language and legal-page translations (main.js, i18n.js, legal.js)` be split into smaller, more focused modules?**
  _Cohesion score 0.1010752688172043 - nodes in this community are weakly interconnected._
- **Why does `@playwright/test` connect `Playwright config and assistant tests` to `Favourites tests and vendor script`, `npm package and dependencies`, `3D menu book tests (menu.spec.js)`, `Section tests (sections.spec.js)`, `Legal and open-now tests`, `Hero tests (hero.spec.js)`, `Translation tests (i18n.spec.js)`?**
  _High betweenness centrality (0.071) - this node is a cross-community bridge._
- **Should `npm package and dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.12105263157894737 - nodes in this community are weakly interconnected._
- **Why does `createConsentManager()` connect `Cookie consent and 6-month renewal (consent.js)` to `Table planner, calendar and closed days (planner.js)`?**
  _High betweenness centrality (0.050) - this node is a cross-community bridge._