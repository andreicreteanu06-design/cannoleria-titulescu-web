# Graph Report - cannoleria-titulescu-web  (2026-12-22)

## Corpus Check
- 58 files · ~75,132 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 11 file(s) not represented in the graph (top: .woff2 6, (none) 3, .ico 1)

## Summary
- 382 nodes · 741 edges · 24 communities (15 shown, 9 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 20 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `2e83090c`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- t
- Favourites tests and vendor script
- Start-up, language and legal-page translations (main.js, i18n.js, legal.js)
- Table planner, calendar and closed days (planner.js)
- Cookie consent and 6-month renewal (consent.js)
- build.mjs
- npm package and dependencies
- Third-party integrations behind consent (integrations.js)
- Product brief (PRODUCT.md)
- assistant-answers.js
- @playwright/test
- menu.spec.js
- sections.spec.js
- Legal and open-now tests
- Agent guide (AGENTS.md)
- Hero tests (hero.spec.js)
- Translation tests (i18n.spec.js)
- planner.spec.js
- pages.spec.js
- Rezervări online: Google Sheets și emailul de confirmare
- booking-script.spec.js
- assistant.spec.js
- polish.spec.js

## God Nodes (most connected - your core abstractions)
1. `t()` - 56 edges
2. `@playwright/test` - 23 edges
3. `loadAnswers()` - 20 edges
4. `createConsentManager()` - 18 edges
5. `initPlanner()` - 17 edges
6. `esc()` - 15 edges
7. `getMenu()` - 13 edges
8. `initFavorites()` - 12 edges
9. `Product` - 12 edges
10. `waUrl()` - 11 edges

## Surprising Connections (you probably didn't know these)
- `Languages` --references--> `t()`  [INFERRED]
  AGENTS.md → js/i18n.js
- `initHero()` --calls--> `assetUrl()`  [EXTRACTED]
  js/hero.js → js/config.js
- `initPlanner()` --calls--> `waUrl()`  [EXTRACTED]
  js/planner.js → js/config.js
- `initContactForm()` --calls--> `t()`  [EXTRACTED]
  js/contact-form.js → js/i18n.js
- `loadAnswers()` --calls--> `t()`  [EXTRACTED]
  js/assistant-answers.js → js/i18n.js

## Import Cycles
- None detected.

## Communities (24 total, 9 thin omitted)

### Community 0 - "t"
Cohesion: 0.14
Nodes (38): initAssistant(), ask(), SUGGESTIONS, ASSET_BASE, assetUrl(), CLOSED_DAYS, CONSENT_SERVICES, MENU_URL (+30 more)

### Community 2 - "Start-up, language and legal-page translations (main.js, i18n.js, legal.js)"
Cohesion: 0.07
Nodes (31): EMAIL, consentManager, initContactForm(), initHero(), SETS, STARTS, ATTRS, dict (+23 more)

### Community 3 - "Table planner, calendar and closed days (planner.js)"
Cohesion: 0.18
Nodes (28): locale, arrow(), cap(), dayLong(), DOW, EXTRAS, fmt(), HOURS (+20 more)

### Community 4 - "Cookie consent and 6-month renewal (consent.js)"
Cohesion: 0.15
Nodes (21): clearStored(), CONSENT_CATEGORIES, CONSENT_MAX_AGE_DAYS, CONSENT_STORAGE_KEY, CONSENT_VERSION, createConsentManager(), acceptAll(), adoptBanner() (+13 more)

### Community 5 - "build.mjs"
Cohesion: 0.10
Nodes (20): ATTRS, BUNDLE, CLOSED_DAYS, decode(), encode(), LANGS, menu, modules() (+12 more)

### Community 6 - "npm package and dependencies"
Cohesion: 0.11
Nodes (20): dependencies, @fontsource-variable/bodoni-moda@^5.3.1, @fontsource-variable/hanken-grotesk@^5.3.1, gsap@^3.15.1, description, devDependencies, @playwright/test@^1.66.1, serve@^14.2.8 (+12 more)

### Community 7 - "Third-party integrations behind consent (integrations.js)"
Cohesion: 0.33
Nodes (12): clearCookiesByPrefix(), applyClarityMasking(), initClarity(), initClarityConsentApiV2(), initGA4(), initGoogleConsentModeV2(), initGoogleMapsFacade(), renderFacade() (+4 more)

### Community 8 - "Product brief (PRODUCT.md)"
Cohesion: 0.15
Nodes (12): Accessibility & Inclusion, Brand Commitments, Capabilities and Constraints, Evidence on Hand, Operating Context, Platform, Positioning, Product (+4 more)

### Community 9 - "assistant-answers.js"
Cohesion: 0.10
Nodes (39): addDays(), cap(), DATE, dayAsked(), dayName(), DOW, EXTRAS, FEAST_DAYS (+31 more)

### Community 10 - "@playwright/test"
Cohesion: 0.20
Nodes (3): browser, @playwright/test, PAGES

### Community 11 - "menu.spec.js"
Cohesion: 0.05
Nodes (17): port, read(), root, rules, TYPES, copies, LEGAL, LOCS (+9 more)

### Community 14 - "Agent guide (AGENTS.md)"
Cohesion: 0.40
Nodes (4): Languages, Page → section → markup, style, script, The code map (Graphify), Where things are

### Community 18 - "planner.spec.js"
Cohesion: 0.22
Nodes (5): CLOSED_DAYS, nextDay(), pickDay(), toDetails(), ymd()

### Community 20 - "Rezervări online: Google Sheets și emailul de confirmare"
Cohesion: 0.29
Nodes (6): Când se schimbă ceva, Datele personale, De verificat după instalare, Instalare (o singură dată, cam 10 minute), Limite de știut, Rezervări online: Google Sheets și emailul de confirmare

### Community 21 - "booking-script.spec.js"
Cohesion: 0.22
Nodes (4): ctx, good, message, NOW

## Knowledge Gaps
- **9 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `t()` connect `t` to `Start-up, language and legal-page translations (main.js, i18n.js, legal.js)`, `Table planner, calendar and closed days (planner.js)`, `Cookie consent and 6-month renewal (consent.js)`, `build.mjs`, `Third-party integrations behind consent (integrations.js)`, `assistant-answers.js`, `Agent guide (AGENTS.md)`?**
  _High betweenness centrality (0.560) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `t()` (e.g. with `Languages` and `build.mjs`) actually correct?**
  _`t()` has 2 INFERRED edges - model-reasoned connections that need verification._
- **Should `t` be split into smaller, more focused modules?**
  _Cohesion score 0.1414141414141414 - nodes in this community are weakly interconnected._
- **Why does `@playwright/test` connect `@playwright/test` to `Favourites tests and vendor script`, `npm package and dependencies`, `menu.spec.js`, `sections.spec.js`, `Legal and open-now tests`, `Hero tests (hero.spec.js)`, `Translation tests (i18n.spec.js)`, `contact.spec.js`, `planner.spec.js`, `pages.spec.js`, `booking-script.spec.js`, `assistant.spec.js`, `polish.spec.js`?**
  _High betweenness centrality (0.271) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `loadAnswers()` (e.g. with `dayName()` and `near()`) actually correct?**
  _`loadAnswers()` has 2 INFERRED edges - model-reasoned connections that need verification._
- **Should `Start-up, language and legal-page translations (main.js, i18n.js, legal.js)` be split into smaller, more focused modules?**
  _Cohesion score 0.07317073170731707 - nodes in this community are weakly interconnected._
- **Why does `createConsentManager()` connect `Cookie consent and 6-month renewal (consent.js)` to `t`?**
  _High betweenness centrality (0.061) - this node is a cross-community bridge._