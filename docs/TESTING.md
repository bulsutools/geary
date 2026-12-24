# Verification and testing specification (TESTING.md): Geary - Unofficial BulSU Student Information Portal

## 1. Document control and verification approach *(ISO/IEC/IEEE 29148 Clause 6.6)*

### 1.1 Document metadata

| Attribute | Details |
| :--- | :--- |
| Document title | Verification and testing specification (TESTING.md): Geary - Unofficial BulSU Student Information Portal |
| Version | `2.0 (SvelteKit SSR Baseline)` |
| Date | `2026-11-24` |
| Standard reference | ISO/IEC 25010:2011/2023 (*Systems and software Quality Requirements and Evaluation [SQuaRE]*) and ISO/IEC/IEEE 29148:2018 Clauses 6.6 and 9.6.4 (*Verification, Validation and Traceability*) |
| Related guides | [ARCHITECTURE.md](./ARCHITECTURE.md), [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md) |
| Status | Approved Verification Baseline |

### 1.2 Verification layers

Geary runs on SvelteKit (Svelte 5 runes) with Tailwind CSS and `@sveltejs/adapter-vercel` dynamic SSR. Verification covers the four layers that match that architecture:

| Layer | Tooling | Scope and purpose |
| :--- | :--- | :--- |
| Layer 1: Typecheck, schema, and SSR build integrity | `svelte-check`, `vite build`, Zod | Enforces TypeScript and Svelte 5 safety, Markdown frontmatter schema rules (`src/lib/content-schema.ts`), SSR route compilation, and Vercel adapter output. |
| Layer 2: Unit tests | `Bun Test` (`bun test`) | Tests pure TypeScript logic and server guards: Markdown parsing and Zod validation, search query normalization, weighted scoring, literal special-character handling, pure `buildSearchIndex()` payload contract (`< 100 KB`), campus-map search/viewport math, SVG map editor geometry/transforms (`map-editor.test.ts`), academic calendar filtering, JSON-LD builders, admin dashboard helpers (`admin.test.ts`), and auth/RBAC/CSRF security invariants (`security.test.ts`). |
| Layer 3: Browser E2E smoke and responsive layout | `Playwright` | Checks real-browser behavior against `vite preview`: `<SearchBar />` hydration and shortcuts, zero-match and offline fallbacks, desktop vs. mobile TOC, `375px` overflow, HTTP `404` recovery (`+error.svelte`), SEO metadata, `/calendar` and `/map` interaction, and dark mode persistence. |
| Layer 4: Accessibility and security | `@axe-core/playwright`, `Playwright` (`security.spec.ts`), `gitleaks`, `bun audit` | Checks WCAG 2.1 Level AA contrast and landmarks in light and dark themes, XSS escaping in search inputs, `/admin` auth/RBAC/CSRF/open-redirect protections, secret scanning, and dependency hygiene. |

## 2. ISO/IEC 25010 quality model mapping

| ISO/IEC 25010 characteristic | Sub-characteristics | Application to Geary | Verification layer and test IDs |
| :--- | :--- | :--- | :--- |
| Functional Suitability | Functional Completeness, Functional Correctness | Validated Markdown ingestion, 7-category grouping, weighted search ranking, conditional TOC, academic calendar, campus map, SEO metadata, and HTTP `404` recovery. | Layer 1 (`TC-BLD-02`, `TC-BLD-03`), Layer 2 (`TC-UNIT-01`, `TC-UNIT-04` to `TC-UNIT-07`, `TC-UNIT-09`), Layer 3 (`TC-E2E-01`, `TC-E2E-03`, `TC-E2E-05` to `TC-E2E-07`, `TC-E2E-09`) |
| Performance Efficiency | Time Behaviour, Resource Utilization | Edge-cached SSR responses (`s-maxage` + `stale-while-revalidate`), lean Svelte 5 client runtime, `< 100 KB` `/search-index.json` payload, and `< 16 ms` synchronous client filtering. | Layer 1 (`TC-BLD-03`), Layer 2 (`TC-UNIT-01`, `TC-UNIT-05`) |
| Usability / Interaction Capability | Appropriateness Recognizability, Operability, Accessibility | Low-cognitive-load layout, `~65ch` prose, keyboard-only search (`/` and `Ctrl+K`), WCAG 2.1 AA contrast in light and dark themes, and zero `375px` horizontal scroll. | Layer 3 (`TC-E2E-01`, `TC-E2E-03`, `TC-E2E-04`, `TC-E2E-08`), Layer 4 (`TC-A11Y-01` to `TC-A11Y-03`) |
| Reliability | Fault Tolerance, Availability | Non-crashing UI when search returns 0 matches or `/search-index.json` fails over mobile data; zero broken internal links. | Layer 1 (`TC-BLD-04`), Layer 3 (`TC-E2E-02`, `TC-E2E-05`) |
| Security | Integrity (XSS Resistance) | Svelte template escaping prevents DOM XSS from search inputs; zero unresolved high or critical runtime dependency flaws. | Layer 2 (`TC-UNIT-02`), Layer 4 (`TC-SEC-01`, `TC-SEC-02`) |
| Maintainability and Portability | Analysability, Modularity, Adaptability | Single-source `categories.ts` enum enforced across Zod, UI, and search; adapter isolated to `vite.config.ts`. | Layer 1 (`TC-BLD-01`, `TC-BLD-02`, `TC-BLD-03`) |

## 3. Test suites and test case specifications (`TC-*`)

#### Contribution form and review

- Verify anonymous and identified submissions, server validation, Turnstile success and failure, and retained input after a failed attempt.
- Verify administrators and editors can review and change statuses, only administrators can delete, counts update, and private data is neither publicly cached nor included in audit summaries.
- Test the form and dashboard for keyboard, mobile, and accessible error handling. Use Cloudflare test keys or a mocked verification response; never bypass verification in production.

#### Article verifier identity and visibility

- Verify an authenticated account can enable or remove the public `Verified by` chip and preview it before saving.
- Verify ordinary article edits preserve verification, the name comes from the authenticated profile (or an admin GitHub username), and editor email addresses are not used as fallback names.
- Verify the database migration leaves existing articles unverified and verification changes are audited and invalidate public caches.
- Verify freshness uses the last verification date and review interval, leaves unverified and static resources without a score, keeps content edits from resetting verification, and records verification history.
- Verify public pages omit freshness scores and show notices only for confirmed reliability problems or consequential pages without a recorded verification.

#### `TC-UNIT-12`: Resource freshness, verification, and maintenance queue
- ISO 25010 characteristic: Functional Suitability (*Functional Correctness*)
- Inputs: `tests/unit/freshness.test.ts` with fixed verification dates and a migrated SQLite database.
- Procedure: Assert score boundaries at verification, review due, and a full overdue interval; unknown scores without verification; static exemption; custom intervals; verification without content or `updatedDate` changes; content edits that preserve verification even when a verifier name is saved again; confirmed status overrides; review flags; queue priority that ranks confirmed problems above a low freshness score; dashboard averages that exclude unverified and static records; and independent verification across separate guide records.
- Pass criteria: Scores follow `max(0, min(100, 100 - 50 * daysSinceVerification / reviewIntervalDays))`, unverified resources stay unscored, and verification history is retained.

### 3.1 Layer 1: Typecheck, schema, and SSR build gate

#### `TC-BLD-01`: TypeScript and Svelte component typecheck
- ISO 25010 characteristic: Maintainability (*Analysability, Modularity*)
- Linked requirements: `CON-TECH-04`, `SRS-NFR-MAINT-01`
- Inputs: Complete source tree (`src/`, `tsconfig.json`, `vite.config.ts`).
- Procedure: Run `bun run check` (`svelte-kit sync && svelte-check --tsconfig ./tsconfig.json`).
- Pass criteria: Exits with code `0` and reports `0` TypeScript or Svelte errors across routes, components, and server modules.

#### `TC-BLD-02`: Zod frontmatter schema enforcement (positive and negative)
- ISO 25010 characteristic: Functional Suitability (*Functional Correctness*)
- Linked requirements: `REQ-ART-01`, `AC-ART-01`, `CON-TECH-04`, `SRS-FUNC-CNT-01`, `SRS-FUNC-CNT-02`, `ERR-09`
- Inputs: Valid `.md` articles in `src/content/guides/` plus negative unit fixtures (missing `title`, invalid `category: "unknown"`, malformed YAML).
- Procedure:
  1. Run `bun test` (`tests/unit/content.test.ts`) to validate every repository article against `articleSchema` and verify invalid frontmatter fixtures reject with Zod errors.
  2. Run `bun run build` (`vite build`) to verify the SSR bundle compiles cleanly.
- Pass criteria:
  - All repository articles pass `articleSchema` and `vite build` exits with code `0`.
  - Invalid frontmatter fixtures throw descriptive Zod diagnostics naming the failing field.

#### `TC-BLD-03`: SSR build, endpoint responses, and cache header verification
- ISO 25010 characteristic: Functional Suitability (*Completeness*) and Performance Efficiency (*Resource Utilization*)
- Linked requirements: `REQ-CAT-01`, `REQ-SRCH-01`, `REQ-ASK-01`, `CON-TECH-01`, `CON-DATA-03`, `SRS-FUNC-RND-01` to `SRS-FUNC-RND-04`, `SRS-FUNC-SRCH-01`, `SRS-FUNC-ASK-01`, `SW-INT-07`, `SRS-NFR-PERF-01`, `SRS-NFR-PERF-03`, `SRS-NFR-PERF-05`
- Inputs: Production SvelteKit build (`bun run build`) and preview server (`vite preview`).
- Procedure: Verify `vite build` completes with `@sveltejs/adapter-vercel`, and confirm `/`, `/guides`, `/guides?category=<slug>`, `/guides/<slug>`, `/documents`, `/documents/<slug>`, `/directories`, `/directories/student-organizations`, `/calendar`, `/map`, `/about`, `/contribute`, `/terms`, `/privacy`, `/search-index.json`, `/ask-index.json`, `/corpus.json`, `/sitemap.xml`, and `/robots.txt` return HTTP `200` with `Cache-Control` headers containing `s-maxage` and `stale-while-revalidate`.
- Pass criteria:
  - Build succeeds cleanly with zero errors.
  - All canonical routes and endpoints respond with HTTP `200` and CDN `Cache-Control` headers; `/search-index.json` is valid JSON and `< 100 KB`.
  - `/corpus.json` is valid JSON, its `articles` count matches the published collection count, and every record's `content` field equals the corresponding `src/content/guides/<slug>.md` file bytes.
  - `/ask-index.json` is valid JSON, size is `< 600 KB`, and every entry carries `slug`, `title`, `excerpt`, `category`, `categoryLabel`, `headings`, `updatedDate` (ISO for articles; empty for undated sources), `url`, and at least one non-empty `chunks` passage.

#### `TC-BLD-04`: Internal link and anchor integrity
- ISO 25010 characteristic: Reliability (*Availability*)
- Linked requirements: `SRS-NFR-REL-02`, `REQ-CAT-04`
- Inputs: Running SvelteKit preview server (`vite preview`).
- Procedure: Crawl `/`, `/guides`, category pages, and article pages in Playwright and verify that every internal `<a href="/...">` and TOC `#...` anchor resolves to an existing route or DOM element ID.
- Pass criteria: `0` broken internal routes (`404` responses on internal links) and `0` orphaned TOC heading anchors.

### 3.2 Layer 2: Unit test suite - pure logic and contracts (`Bun Test`)

#### `TC-UNIT-01`: Multi-term query normalization and weighted relevance scoring
- ISO 25010 characteristic: Functional Suitability (*Functional Correctness*) and Performance Efficiency (*Time Behaviour*)
- Linked requirements: `REQ-SRCH-03`, `SRS-FUNC-SRCH-03`, `SRS-NFR-PERF-04`, `UC-01`
- Inputs: Pure search helper (`filterAndRankArticles(items, query)`) and a fixture corpus of `SearchIndexItem[]`.
- Procedure: Run assertions for multi-word queries (`"latin honors"`, `"  TOR  "`, `"inc completion"`), verifying that title matches outrank heading matches, which outrank body preview matches, with output capped at `<= 8` items. Time execution against `200` synthetic items.
- Pass criteria: Ranking follows field weights (`title > headings > preview/categoryLabel`), results never exceed `8`, and execution completes in `< 16 ms`.

#### `TC-UNIT-02`: Literal substring safety for regex and special characters
- ISO 25010 characteristic: Reliability (*Fault Tolerance*) and Security (*Integrity*)
- Linked requirements: `SRS-FUNC-SRCH-03`, `ERR-03`, `EF-01C`
- Inputs: Queries containing regex metacharacters (`"[INC] (2026)*?\\+"`, `"GWA > 1.75"`).
- Procedure: Pass special-character strings directly to the search scoring helper.
- Pass criteria: Zero `SyntaxError` exceptions; special characters match literally when present or return `[]`.

#### `TC-UNIT-03`: Whitespace-only and empty query handling
- ISO 25010 characteristic: Functional Suitability (*Correctness*)
- Linked requirements: `SRS-FUNC-SRCH-03`, `EF-01C`
- Inputs: Queries `""`, `"   "`, and `"\t\n"`.
- Procedure: Invoke the search scoring helper with empty and whitespace inputs.
- Pass criteria: Returns `[]` without matching all articles.

#### `TC-UNIT-04`: Article helpers

`tests/unit/guides.test.ts` checks article slugs, previews, related articles, deterministic daily groups, and UTC date formatting.

#### `TC-UNIT-05`: Pure `buildSearchIndex()` payload schema contract (`< 100 KB`)
- ISO 25010 characteristic: Functional Suitability (*Completeness*) and Maintainability
- Linked requirements: `REQ-SRCH-01`, `SW-INT-03`, `SRS-FUNC-SRCH-01`, `SRS-NFR-PERF-03`
- Inputs: Repository Markdown articles loaded and serialized directly through pure `buildSearchIndex()`.
- Procedure: Validate every array entry against a Zod contract requiring `slug`, `title`, `preview`, `category` (in `CATEGORY_SLUGS`), `categoryLabel` and `headings` (`string[]`), and assert serialized UTF-8 byte length `< 100 KB`.
- Pass criteria: 100% of serialized entries satisfy the `SearchIndexItem` Zod schema, match the repository article count, and remain `< 100 KB` (no pre-built build-output file dependency).

#### `TC-UNIT-06`: Campus map search and viewport math
- ISO 25010 characteristic: Functional Suitability (*Functional Correctness*) and Usability (*Operability*)
- Linked requirements: `REQ-MAP-01` to `REQ-MAP-04`, `SRS-FUNC-MAP-01`, `SRS-FUNC-MAP-02`
- Inputs: Pure campus-map search and viewport helpers with representative building and location data.
- Procedure: Run `tests/unit/map-search.test.ts` to verify location-first matching, parent-building labels, literal query safety, and bounded pan, zoom, and reset viewBox calculations.
- Pass criteria: Office and building queries resolve to the expected parent building, viewport bounds hold, and empty or unmatched queries return without throwing.

#### `TC-UNIT-07`: Academic calendar dataset, filtering, and chronological grouping
- ISO 25010 characteristic: Functional Suitability (*Functional Correctness*)
- Linked requirements: `UI-INT-01` (`/calendar`)
- Inputs: `src/data/academic-calendar.ts` and `src/lib/calendar.ts`.
- Procedure: Run `tests/unit/calendar.test.ts` to verify dataset completeness, unique IDs, multi-category and token filtering, and chronological month grouping.
- Pass criteria: All assertions pass with `0` failures.

#### `TC-UNIT-08`: MCP corpus tools and JSON-RPC dispatch
- ISO 25010 characteristic: Functional Suitability (*Functional Correctness*) and Reliability (*Fault Tolerance*)
- Linked requirements: `REQ-MCP-01` to `REQ-MCP-04`, `SW-INT-05`, `SW-INT-06`, `SRS-FUNC-MCP-02` to `SRS-FUNC-MCP-04`
- Inputs: `tests/unit/mcp.test.ts` fixture corpus plus `mcp/corpus.ts` tool functions and `mcp/worker.ts` `handleJsonRpc` dispatcher.
- Procedure: Assert `initialize`/`tools/list`/`tools/call`/`ping` responses, `search_articles` ranking and `category` filtering, `get_article` verbatim content and clean unknown-slug `isError`, `list_categories` tree shape, `get_freshness` oldest-date computation, and JSON-RPC error codes for malformed payloads, unknown methods, and notifications.
- Pass criteria: All four tools return spec-shaped results; unknown slugs produce `isError: true` tool results (not thrown exceptions); invalid categories and malformed JSON produce correct JSON-RPC errors; `0` uncaught exceptions.

#### `TC-UNIT-09`: Ask corpus chunking, retrieval, prompt & citation parsing
- ISO 25010 characteristic: Functional Suitability (*Functional Correctness*) and Reliability (*Fault Tolerance*)
- Linked requirements: `REQ-ASK-01` to `REQ-ASK-04`, `SW-INT-07`, `SW-INT-08`, `SRS-FUNC-ASK-01` to `SRS-FUNC-ASK-04`, `UC-07`, `EF-07A` to `EF-07D`, `ERR-11`
- Inputs: `tests/unit/ask.test.ts` fixtures of `AskIndexItem[]` plus raw Markdown bodies.
- Procedure:
  1. Verify `buildAskChunks` splits bodies into `<= ~1,400`-char passages without dropping text and handles empty bodies.
  2. Verify `retrieveAskSources` ranks scholarship/document questions to the correct articles, caps at 6 sources / 2 per article, and returns `[]` for unrelated or whitespace queries.
  3. Verify `hasAnswerableEvidence` gates weak matches; `buildAskMessages` embeds sources with `[n]` ordering and `updatedDate`; `parseCitedAnswer` detects `NOT_COVERED` and converts valid `[n]` markers into citation segments while leaving out-of-range markers literal.
- Pass criteria: Retrieval is deterministic, citation indices always map to real sources, `NOT_COVERED` never yields answer segments, and malformed markers degrade safely.

#### `TC-UNIT-11`: ACRE reference detection, indexing, and Related Resources
- ISO 25010 characteristic: Functional Suitability (*Functional Correctness*) and Reliability (*Maturity*)
- Inputs: `tests/unit/acre.test.ts` with a migrated and seeded SQLite database.
- Procedure:
  1. Extract Markdown, HTML, and card hrefs without matching plain-text titles.
  2. Index a guide that links to a document and confirm the document Related Resources query returns the guide.
  3. Add, remove, rename-title, and delete a temporary guide; confirm derived edges reconcile and duplicates collapse.
  4. Record unresolved internal hrefs; skip external and self links.
  5. Hide unpublished calendar events from public related queries.
  6. Rebuild the index twice and confirm idempotent restoration of derived edges.
  7. Confirm a document that references both an office directory record and that office's map location shows one Related Resources destination.
- Pass criteria: Related Resources stay synchronized with authoritative content, structured relationships remain, directory and map presentations of the same office collapse to one destination, and rebuild recovers a wiped derived index.

#### `TC-UNIT-10`: Wizard helpers — retired

The wizard and its test were removed.

### 3.3 Layer 3: Browser E2E smoke and responsive layout suite (`Playwright`)

#### `TC-E2E-01`: `<SearchBar />` Svelte 5 hydration and keyboard flow
- ISO 25010 characteristic: Usability (*Operability*) and Functional Suitability
- Linked requirements: `REQ-SRCH-02` to `REQ-SRCH-04`, `AC-SRCH-02` to `AC-SRCH-04`, `SRS-FUNC-SRCH-02` to `SRS-FUNC-SRCH-04`, `UJ-01`, `UC-01`, `AF-01A`, `AF-01B`
- Inputs: Built site served locally via `vite preview`.
- Procedure:
  1. Load `/`; confirm zero console or page errors and confirm `/search-index.json` fetches lazily once on focus or input.
  2. Press `/` or `Ctrl+K` while the body is focused to focus `<SearchBar />`; type `"TOR"` (or another sample article keyword); press `ArrowDown` and `Enter` to open the top result.
  3. On `/guides/[slug]`, verify the Header `<SearchBar />` opens with `Ctrl+K` or `/` and closes on `Escape`.
- Pass criteria: Search results render with category badges, keyboard navigation navigates to `/guides/<slug>`, and `Escape` closes the dropdown.

#### `TC-E2E-02`: Off-nominal search recovery (zero-match and fetch failure)
- ISO 25010 characteristic: Reliability (*Fault Tolerance*)
- Linked requirements: `REQ-SRCH-05`, `SRS-FUNC-SRCH-05`, `SRS-NFR-REL-01`, `EF-01A`, `EF-01B`, `ERR-01`, `ERR-02`
- Inputs: Preview server running under Playwright.
- Procedure:
  1. Type `"zzzznonexistent"` into `<SearchBar />` and inspect the dropdown.
  2. In a fresh page context, intercept `/search-index.json` via `page.route()` to return HTTP `500` or abort the request, focus `<SearchBar />`, and type a query.
- Pass criteria:
  - Zero-match state displays an empty message and 7 clickable links pointing to `/guides?category=<slug>`.
  - Fetch failure logs zero uncaught exceptions and renders fallback links to all 7 categories.

#### `TC-E2E-03`: Responsive table of contents behavior
- ISO 25010 characteristic: Usability (*Operability, Appropriateness Recognizability*)
- Linked requirements: `REQ-ART-04`, `AC-ART-04`, `SRS-FUNC-RND-05`, `UJ-03`, `AF-03A`, `EF-03A`, `ERR-05`
- Inputs: Sample article with `>= 2` `h2`/`h3` headings.
- Procedure:
  1. Visit `/guides/<slug>` at `1280x800`: assert the desktop `<aside>` TOC is visible and the mobile `<details>` TOC is hidden.
  2. Visit `/guides/<slug>` at `375x812`: assert the desktop sidebar is hidden and the collapsed `<details>` TOC expands on tap to show section links.
- Pass criteria: TOC switches at the `1024px` breakpoint, clicking a TOC link updates the URL hash to `#heading-slug`, and articles with `< 2` headings render no TOC container.

#### `TC-E2E-04`: Cross-viewport horizontal overflow gate
- ISO 25010 characteristic: Usability (*Operability*)
- Linked requirements: `REQ-UI-02`, `SRS-FUNC-UI-04`, `SRS-NFR-USAB-04`, `EF-03C`, `ERR-07`
- Inputs: Routes `/`, `/guides`, `/guides?category=<slug>`, `/guides/<slug>` (including a Markdown table), `/calendar`, `/map`, and an unknown route (HTTP `404`).
- Procedure: Evaluate `document.documentElement.scrollWidth <= window.innerWidth` in Playwright at `375x812` (mobile), `768x1024` (tablet), and `1280x800` (desktop).
- Pass criteria: `scrollWidth <= innerWidth` is `true` for every tested route and viewport.

#### `TC-E2E-05`: Custom `404` error page recovery
- ISO 25010 characteristic: Reliability (*Fault Tolerance*) and Usability
- Linked requirements: `REQ-UI-05`, `AC-UI-05`, `SRS-FUNC-RND-06`, `UC-04`, `ERR-08`
- Inputs: Preview server (`vite preview`).
- Procedure: Navigate to `/this-route-does-not-exist` and inspect the HTTP status and rendered UI.
- Pass criteria: Returns HTTP `404`, renders the styled BulSUan `404` view with a hydrated `<SearchBar />`, links to all 7 categories, and a working `"Back to Home"` link to `/`.

#### `TC-E2E-06`: SEO metadata, sitemap, `robots.txt`, JSON-LD, and `404` `noindex`
- ISO 25010 characteristic: Functional Suitability (*Completeness*) and Compatibility
- Linked requirements: `UI-INT-01`, `SW-INT-01`
- Inputs: Preview server (`vite preview`).
- Procedure: Check `<link rel="canonical">`, Open Graph (`og:title`, `og:description`, `og:type`, `og:url`, `og:image`), and Twitter `summary_large_image` tags across `/`, `/guides?category=academics`, and `/guides/<slug>`; parse JSON-LD blocks (`WebSite`, `Article`, `BreadcrumbList`); fetch `/robots.txt`, `/sitemap.xml`, and `/og-image.png`; verify HTTP `404` pages include `<meta name="robots" content="noindex, follow">` and `/404` is excluded from `/sitemap.xml`.
- Pass criteria: Every checked page has an absolute canonical URL, valid Open Graph and Twitter metadata, parseable JSON-LD matching the page type, reachable `og-image.png` and `sitemap.xml`, `Cache-Control` edge headers, and `noindex` on `404`.

#### `TC-E2E-07`: Interactive 2D campus map (`/map`)
- ISO 25010 characteristic: Functional Suitability and Operability
- Linked requirements: `REQ-MAP-01` to `REQ-MAP-04`, `SRS-FUNC-MAP-01`, `SRS-FUNC-MAP-02`
- Procedure: Visit `/map`, search `"Registrar"` in the map search input, verify a match appears showing `Flores Hall`, select it, verify `Flores Hall` becomes active on the SVG map and displays `Office of the University Registrar` in the inspector, click `Roxas Hall` directly on the map, and exercise zoom and reset controls.
- Pass criteria: Location search maps matches to parent buildings, clicking a building or choosing a search result updates the inspector without runtime errors, and `/map` passes `TC-E2E-04` and `TC-A11Y-01` with `0` violations.

#### `TC-E2E-10`: Wizard flow — retired

The wizard and its test were removed.

### 3.4 Layer 4: Accessibility and security suite

See [SECURITY.md](./SECURITY.md) for Geary's OWASP ASVS 5.0 Level 1 control mapping and STRIDE threat model.

#### `TC-A11Y-01`: Automated WCAG 2.1 Level AA scan (`@axe-core/playwright`)
- ISO 25010 characteristic: Usability (*Accessibility*)
- Linked requirements: `REQ-UI-01`, `SRS-NFR-USAB-01`, `SRS-NFR-USAB-03`
- Inputs: Pages `/`, `/guides?category=<slug>`, `/guides/<slug>`, `/calendar`, `/map`, and HTTP `404`.
- Procedure: Run `new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()` on each representative page template, including the open `<SearchBar />` dropdown state.
- Pass criteria: `violations.length === 0`, confirming WCAG 2.1 Level AA contrast across all [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md) tokens.

#### `TC-A11Y-02`: Semantic landmarks, single `<h1>`, and keyboard focus visibility
- ISO 25010 characteristic: Usability (*Accessibility, Operability*)
- Linked requirements: `SRS-NFR-USAB-02`, `SRS-NFR-USAB-03`
- Inputs: Rendered DOM of `/`, `/guides?category=<slug>`, and `/guides/<slug>`.
- Procedure: Assert landmark presence (`header`, `nav`, `main`, `footer`, plus `article` on article pages), count `<h1>` elements (`=== 1`), and verify `Tab` navigation moves through interactive controls in order.
- Pass criteria: Exactly `1` `<h1>` per page, all required HTML5 landmarks present, and focusable controls maintain accessible labels and ARIA states (`aria-expanded`, `role="listbox"`).

#### `TC-SEC-01`: DOM-based XSS resistance in `<SearchBar />`
- ISO 25010 characteristic: Security (*Integrity*)
- Linked requirements: `SRS-NFR-SEC-01`, `ERR-03`
- Inputs: `<SearchBar />` rendered on `/` in Playwright.
- Procedure: Attach a `page.on('dialog')` listener, type `<script>alert('xss')</script>` and `<img src=x onerror=alert(1)>` into `<SearchBar />`, and inspect rendered DOM text.
- Pass criteria: Zero JavaScript dialogs execute; raw input renders as escaped text inside the zero-match message.

#### `TC-SEC-02`: Dependency vulnerability hygiene
- ISO 25010 characteristic: Security (*Integrity*)
- Linked requirements: `SRS-NFR-SEC-02`
- Inputs: `bun.lock` and installed dependencies.
- Procedure: Run `bun audit` before merging dependency updates or cutting a release.
- Pass criteria: Zero unresolved `high` or `critical` runtime vulnerabilities in client-shipped dependencies (`svelte`, `@sveltejs/kit`).

### 3.5 Dark mode verification

Automated verification gates for `BL-22` (`RTM-22`), executed in `tests/e2e/smoke.spec.ts`:

#### `TC-E2E-08`: Theme preference, persistence, and no-flash rendering
- Linked requirements: `RTM-22`, [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md) §2.2
- Procedure: Select Light, Dark, and System default on representative routes, reload the page, and emulate both light and dark system schemes while System default is active. Confirm the chosen preference persists and applies before the first visible paint.
- Pass criteria: The keyboard-operable menu exposes Light, Dark, and System default with sun, moon, and monitor semantics; the chosen preference persists; System default follows the emulated scheme; and neither theme flashes the opposite canvas on initial load.

#### `TC-A11Y-03`: Dark mode WCAG 2.1 AA audit
- Linked requirements: `RTM-22`, [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md) §2.2
- Procedure: Run Axe against representative Home, Category, Article, Map, and `404` pages with the dark theme active.
- Pass criteria: `violations.length === 0` across contrast, landmark, focus, and control-name checks.

### 3.6 Ask Geary floating widget verification

#### `TC-E2E-09`: Ask Geary widget retrieval, cited answer & fallbacks
- ISO 25010 characteristic: Functional Suitability and Usability (*Operability*)
- Linked requirements: `REQ-ASK-02` to `REQ-ASK-05`, `AC-ASK-02` to `AC-ASK-05`, `SRS-FUNC-ASK-02` to `SRS-FUNC-ASK-05`, `SRS-NFR-REL-03`, `SRS-NFR-SEC-03`, `UJ-07`, `UC-07`, `EF-07A` to `EF-07D`, `ERR-10` to `ERR-12`
- Inputs: Built site served via `vite preview`; `/api/ask` intercepted with `page.route()` since Workers AI bindings do not run under local preview.
- Procedure:
  1. Load `/`; assert the **Ask Geary** floating launcher is visible and closed by default with a `1` unread badge; click it to open, assert the badge clears, `"Hi! What can I help you with?"` is visible, and submit `"how do I apply for a scholarship"`; assert `/ask-index.json` fetched once and `POST /api/ask` fired with `{ query, sources }` with retrieved article, page, calendar, or map sources and recent conversation history.
  2. Fulfill `/api/ask` with `{ "answer": "Apply through the online admissions portal [1] after preparing documents [2]." }`; assert `[1]`/`[2]` render as links to real article URLs and the Sources list shows cited titles and available update dates.
  3. Submit an unrelated question (e.g., "zzzz quantum physics"); assert no `POST /api/ask` request fires and the not-covered notice renders.
  4. Intercept `/api/ask` returning `{ "answer": "NOT_COVERED" }`; assert the not-covered UI renders.
  5. In a fresh context, fail `/ask-index.json` (HTTP 500) and `/api/ask` (HTTP 503); open **Ask Geary** and assert the short friendly unavailable chat message renders with zero page errors.
- Pass criteria: Cited answers link only to indexed article URLs; unsupported questions never reach the answer endpoint; all failure modes render recovery UI with zero uncaught exceptions.

## 4. Test execution pipeline and PR verification gates

Tests run in five stages:

```text
[1. Lint & Typecheck] -> [2. Schema & Unit tests] -> [3. Dual SSR builds] -> [4. E2E & Axe] -> [5. Security suite]
  lint / check            drizzle-kit / bun test      build / build:cloudflare   smoke.spec.ts    gitleaks / security.spec.ts
```

| Script command | Tool | Target verification | Where it runs |
| :--- | :--- | :--- | :--- |
| `bun run lint` | `oxlint` | Static lint across `src`, `tests`, and `scripts` | CI (`.github/workflows/ci.yml`) and local PR prep |
| `bun run check` | `svelte-check` | `TC-BLD-01` (TypeScript and Svelte diagnostics) | CI (`.github/workflows/ci.yml`) and local PR prep |
| `bunx drizzle-kit check` | `drizzle-kit` | Drizzle schema/migration snapshot consistency | CI (`.github/workflows/ci.yml`) |
| `bun test` (`bun run test:unit`) | `bun test` | `TC-BLD-02`, `TC-UNIT-01` to `TC-UNIT-09`, `TC-UNIT-11`, `TC-UNIT-12`, plus `admin.test.ts`, `map-editor.test.ts`, `security.test.ts` | CI (`.github/workflows/ci.yml`) and local PR prep |
| `bun run build` | `vite build` | `TC-BLD-03` (SvelteKit + `@sveltejs/adapter-vercel` SSR build) | CI (`.github/workflows/ci.yml`) and local PR prep |
| `bun run build:cloudflare` | `vite build` | SvelteKit + `@sveltejs/adapter-cloudflare` SSR build (`DEPLOY_TARGET=cloudflare`) | CI (`.github/workflows/ci.yml`) |
| `bun run test:e2e` | `playwright test` | `TC-BLD-03`, `TC-BLD-04`, `TC-E2E-01` to `TC-E2E-10`, `TC-A11Y-01` to `TC-A11Y-03`, `TC-SEC-01`, and `tests/e2e/security.spec.ts` | CI (`.github/workflows/ci.yml`) and local before merging UI/route/auth PRs |
| `bun audit` | `bun audit` | `TC-SEC-02` (dependency vulnerability check) | Local before merging dependency changes or releases |

`.github/workflows/ci.yml` runs `verify`, `e2e`, and `security` automatically on every pull request. Contributors changing layouts, styles, interactive components, routes, or content schemas should also run `bun run test:e2e` locally before requesting review.

### 4.1 GitHub Actions continuous integration (CI) automation

Following organization standards from `bulsutools/room-tba`, automated checks run on pull requests and pushes to `main`:

| Workflow file | Trigger events | Checks and responsibilities |
| :--- | :--- | :--- |
| `.github/workflows/ci.yml` | `pull_request`, `push: [main]` | Runs `verify` (`bun run lint`, `bun run check`, `bunx drizzle-kit check`, `db:push && db:seed`, `bun test tests/unit`, `bun run build`, `bun run build:cloudflare`), `e2e` (`tests/e2e/smoke.spec.ts`), and `security` (`gitleaks`, `tests/unit/security.test.ts`, `tests/e2e/security.spec.ts`). |
| `.github/workflows/dependency-review.yml` | `pull_request` | Audits `bun.lock` via `bun audit --audit-level=high` (blocks high/critical CVEs). |
| `.github/workflows/codeql.yml` | `pull_request`, `push: [main]`, weekly cron | Static application security testing (SAST) for `javascript-typescript`. |



### Guide resource cards

Run `bunx playwright test tests/e2e/guide-resources.spec.ts` with a disposable seeded database after a build. Verify that the editor requests choices only when the picker opens, that cards retain their placement after saving, and that the retired relationship routes are unavailable.
