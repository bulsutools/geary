# Software architecture document: Geary - Unofficial BulSU Student Information Portal

## 1. Document control and architectural scope

| Attribute | Details |
| :--- | :--- |
| Document title | Software architecture document: Geary - Unofficial BulSU Student Information Portal |
| Version | `2.0 (SvelteKit SSR Architecture)` |
| Date | `2026-11-24` |
| Standard reference | ISO/IEC/IEEE 42010 (*Architecture description*) and ISO/IEC/IEEE 12207 Clause 6.4.3 (*Architecture Definition Process*) |
| Related guide | [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md) |
| Status | Approved for SvelteKit SSR migration |

This document specifies Geary's technology stack, SSR and edge-caching pipeline, Markdown content ingestion pipeline, Svelte 5 component responsibilities, TypeScript and Zod contracts, and repository layout. Contributors working on content, routes, or UI components share these boundaries so pull requests stay isolated and reviewable.


## 2. Technology stack

| Layer | Technology | Role in Geary | Architectural rationale |
| :--- | :--- | :--- | :--- |
| Runtime, package manager, and test runner | Bun (`bun.lock`, `bun test`) | Manages dependencies, runs SvelteKit/Vite CLI scripts, and executes pure TypeScript unit tests. | Fast single runtime with a built-in test runner and deterministic lockfile across contributor machines and CI. |
| Meta-framework & SSR engine | SvelteKit + Svelte 5 (runes) | Renders routes, layouts, error pages, and server endpoints (`+page.server.ts`, `+server.ts`) dynamically on demand. | Unified `.svelte` component model across static markup and interactive UI with fine-grained runes reactivity and zero React runtime overhead. |
| Deployment adapter | `@sveltejs/adapter-vercel` / `@sveltejs/adapter-cloudflare` | Targets Vercel serverless SSR by default or Cloudflare Workers (`DEPLOY_TARGET=cloudflare`) with CDN `Cache-Control` (`s-maxage` + `stale-while-revalidate`) edge caching. | Keeps `$0.00/month` free-tier hosting while unlocking dynamic SSR routes and endpoints without vendor lock-in inside app code. |
| Styling and design system | Tailwind CSS v4 (`@tailwindcss/vite`) + `bits-ui` | Generates utility classes, semantic tokens, scoped prose rules, and accessible UI primitives (dialogs, menus, popovers). | Produces small purged CSS bundles tied directly to [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md) tokens without runtime styling overhead. |
| Database and admin editing | Turso (`@libsql/client`) + `drizzle-orm` + `@milkdown/kit` | Stores articles, academic calendar events, campus map data, admin users, sessions, and audit logs; powers `/admin` WYSIWYG editing and graphical SVG map editing. | Enables live editorial workflows and API-backed reads without coupling public routes to static files. |
| Linting and static checks | `oxlint` + `svelte-check` | Runs fast JS/TS linting (`bun run lint`) and Svelte 5 / TypeScript diagnostics (`bun run check`). | Catches type, accessibility, and code-hygiene issues in milliseconds during local prep and CI. |
| Content and schema layer | Vite `?raw` glob + `gray-matter` + `marked` + `zod` | Bundles `src/content/articles/**/*.md`, `src/content/documents/*.json`, and `src/content/directories/*.json` into the SSR server bundle, validates frontmatter/JSON with Zod, extracts `h2`/`h3` headings + plain-text previews, and compiles GFM HTML. | Single-pass ingestion with zero extra database dependencies and zero Svelte template syntax collisions. |
| Search index and scorer | SSR JSON endpoint (`src/routes/search-index.json/+server.ts`) + TypeScript scorer | Serves an edge-cached JSON index built via pure `buildSearchIndex()` and scores queries synchronously in `SearchBar.svelte`. | Requires no external search SaaS and runs client-side matching with zero backend latency. |
| Ask corpus and retrieval | SSR JSON endpoint (`src/routes/ask-index.json/+server.ts`) + TypeScript retriever (`src/lib/ask.ts`) | Emits chunked article and Geary information page passages alongside academic calendar events and campus map locations; `<AskPanel />` retrieves top-k evidence client-side with the same literal-token scoring family as site search. | Keeps retrieval private, instant, and backend-free; no embeddings index or vector database required. |
| Answer generation | SvelteKit server route (`src/routes/api/ask/+server.ts`) + Workers AI | Single stateless `POST /api/ask` endpoint validates the payload and calls Workers AI with a citation-grounded prompt; stores nothing. Local development can use the Workers AI REST API with private credentials. | One runtime hop only when evidence exists; queries stay ephemeral per `SRS-NFR-SEC-03`. |

## 3. High-level system and SSR architecture

### 3.1 Build-time versus runtime pipeline

Geary bundles Git-tracked Markdown sources directly into the SvelteKit SSR build via Vite `?raw` glob imports, then serves edge-cached HTML, XML, and JSON responses on Vercel. Automated CI in `.github/workflows/ci.yml` runs typechecks (`svelte-check`), unit tests (`bun test`), and the SvelteKit production build (`vite build`) on every pull request.

```mermaid
flowchart TB
    subgraph ContentConfig["1. Source & Configuration Layer (Git)"]
        MD["Markdown Articles (src/content/articles/*.md)"]
        CAT["Canonical Category Registry (src/data/categories.ts)"]
        SCHEMA["Zod Article Schema (src/lib/content-schema.ts)"]
    end

    subgraph BuildPipeline["2. SvelteKit Build Pipeline (vite build + adapter-vercel)"]
        GLOB["Vite ?raw Glob Bundler (src/lib/server/content.ts)"]
        SVELTE["Svelte 5 Compiler & Route Bundler"]
        TAILWIND["Tailwind CSS v4 Vite Plugin"]
    end

    subgraph ServerRuntime["3. Vercel SSR Runtime + CDN Edge Cache"]
        LOADER["gray-matter + Zod Validation + marked Compiler"]
        ROUTES["SSR Route Loaders (+page.server.ts)"]
        ENDPOINTS["SSR Endpoints (/search-index.json, /sitemap.xml, /robots.txt)"]
        CACHE["CDN Cache-Control (s-maxage + stale-while-revalidate)"]
    end

    subgraph ClientRuntime["4. Browser Runtime (HTTPS)"]
        SSR_HTML["Hydrated Svelte 5 DOM + Persistent Layout Shell"]
        INTERACTIVE["SearchBar, ExploreSpotlight, AcademicCalendar, CampusMap, AskPanel, ClearanceWizard"]
    end

    MD --> GLOB
    CAT --> SCHEMA
    SCHEMA --> LOADER
    GLOB --> LOADER
    SVELTE --> ROUTES
    TAILWIND --> SSR_HTML
    LOADER --> ROUTES
    LOADER --> ENDPOINTS
    ROUTES --> CACHE
    ENDPOINTS --> CACHE
    CACHE --> SSR_HTML
    SSR_HTML --> INTERACTIVE
    ENDPOINTS -.->|"Fetched once on focus/input"| INTERACTIVE
```

### 3.2 SSR, hydration, and caching boundary

- **Dynamic SSR with CDN edge caching:** All page routes (`+page.server.ts`) and data endpoints (`/search-index.json`, `/sitemap.xml`, `/robots.txt`) set `Cache-Control: public, max-age=0, s-maxage=3600, stale-while-revalidate=86400` via `setHeaders()` / `Response` headers so Vercel's CDN serves repeat hits from the edge while keeping SSR dynamic.
- **Unified Svelte 5 components:** Layouts (`+layout.svelte`), navigation (`Header.svelte`, `Footer.svelte`, `ThemeToggle.svelte`), reading views (`ArticleLayout.svelte`, `TableOfContents.svelte`), and interactive widgets (`SearchBar.svelte`, `ExploreSpotlight.svelte`, `AcademicCalendar.svelte`, `CampusMap.svelte`, `AskPanel.svelte`, `ClearanceWizard.svelte`) are all authored in Svelte 5 runes (`$state`, `$derived`, `$effect`, `$props`).
- **No-flash theme bootstrap:** `src/app.html` runs a minimal synchronous inline script before first paint to apply the `dark` class from `localStorage` (`geary-theme`) or `prefers-color-scheme`, synchronized with `ThemeToggle.svelte`.
- **SPA-safe lifecycle cleanup:** Because SvelteKit keeps `+layout.svelte` mounted across client-side route transitions, global keyboard listeners (`/` and `Ctrl/Cmd+K` via `src/lib/search-shortcut.ts`), timers, and `<canvas>` animations clean up deterministically inside `$effect` teardowns.

### 3.3 Content-to-route propagation

Adding or editing a single `.md` file in `src/content/articles/` automatically propagates through `src/lib/server/content.ts` to six surfaces:

1. **Student Guide Article & Document views (`/articles/[slug]`, `/documents/[slug]`) Document views (`/guides/[slug]`, `/documents/[slug]`):** Validates frontmatter/JSON with Zod, compiles Markdown prose via `marked` with unique heading `id`s, builds breadcrumbs, and preserves 301 redirects from migrated `/articles/*` URLs to `/documents/*`.
2. **Category, Document & Directory collections (`/guides?category=<slug>`, `/documents`, `/directories`, `/directories/[slug]`):** Updates guide counts, filters documents by category/aliases, and provides searchable, filterable directory tables.
3. **Student Guides index (`/guides`):** Filters the article list by search query and category.
4. **Home hero (`/`):** Provides search and links to the calendar, map, and contribution page.
5. **Search & sitemap endpoints (`/search-index.json`, `/sitemap.xml`):** Serializes the article's `slug`, `title`, body `preview`, `category`, `categoryLabel`, and `headings` array via pure `buildSearchIndex()`, and lists the canonical URL in `/sitemap.xml`.
6. **Ask corpus (`/ask-index.json`):** Serializes article and information page passages, academic calendar events, and campus map locations as retrievable `AskIndexItem` entries with source URLs. Calendar entries include the academic year, date, category, and applicable change notice, and link to `/calendar` with month and event query parameters; map entries identify their parent building and available floor details, and link to `/map` with building and optional location query parameters.

### 3.4 Guide resource cards

The guide editor inserts Markdown card blocks containing canonical Geary URLs. It loads choices on demand from the authenticated `GET /admin/guide-resources` route. Queries are limited to one resource type and at most 40 matching results. An existing guide loads only the resources already used in its card blocks.

Guide saves validate new card destinations. Public guides resolve cards against current resources and omit destinations that are no longer available. Calendar cards resolve the event ID to the current month after rescheduling. Card contents belong to the guide and do not modify the linked resource.

### 3.5 Directory tables

Each directory collection stores its ordered column definitions, notes, and entry details setting. The admin and public tables read the same definitions for built-in and custom directories. Existing JSON records are adapted to the configured columns, while new cells are stored by stable column key in the record JSON. Changing a column label or position leaves entry values intact.

### 3.6 Canonical entities and standalone domains

Directories owns tabular reference collections stored in `directory_collections` and `directory_records`. Student Guides, Documents, Campus Map, and Academic Calendar are standalone domains with their own authoritative tables (`articles`, `documents`, `map_*`, `calendar_events`) and dedicated public/admin routes. Shared canonical identity and relationship modules live under `src/lib/server/directories/`.

`directory_entities` registers stable identities across all domains. Database triggers create and remove identities with their source rows. Only `record` entities belong to a `directory_collections` row (`collection_slug IS NOT NULL`); standalone domain entities (`guide`, `document`, `building`, `location`, `college`, `park`, `gate`, `walkway`, `event`) carry `collection_slug IS NULL`. `directory_relationships` constrains endpoints with foreign keys, prevents duplicate edges, and limits single-valued office location, document issuer, and containment relationships. Building containment derives from the typed parent foreign keys.

### 3.7 Automatic Cross-Reference Engine (ACRE)

ACRE treats `directory_relationships` as the derived reference index. On resource create, update, publish, unpublish, and delete, it extracts explicit Markdown links, HTML hrefs, guide cards, structured href fields, and directory/map URLs, then resolves them to canonical entity IDs. Detection is deterministic: no fuzzy title matching and no plain-text mentions. External links, self-references, and generated Related Resources markup are excluded.

Derived `references` edges use `acre:` identifiers and are reconciled per source resource. Structured edges (`located-at`, `issued-by`, `contained-in`, `organized-by`, `requires`) and unmatched manual `references` stay until they can be reconstructed from authoritative fields. Unresolved internal hrefs and indexing failures are stored in `acre_unresolved_references` and `acre_index_state`. Public pages query incoming and structured relationships by entity ID; they do not extract references or scan the full catalog. When an office directory record and its campus-map place both represent the same office, Related Resources shows the directory record once and uses that office page as the destination. Each presentation still links to the other. The derived index is rebuilt from authoritative content during seed and migration, and individual resources are reindexed when they are saved.

Former `/directories/university-documents`, `/directories/campus-map-directory`, and `/directories/academic-calendar-ay-2026-2027` URLs (and their legacy aliases and admin equivalents) redirect permanently (301) to `/documents`, `/map`, and `/calendar`, preserving deep-linked records.

## 4. Component architecture and responsibilities

### 4.1 Component composition hierarchy

```mermaid
flowchart TD
    subgraph Routes["SvelteKit Routes (src/routes/)"]
        R_LAY["+layout.svelte"]
        R_ERR["+error.svelte (HTTP 404)"]
        R_HOME["+page.svelte (/)"]
        R_CAT["categories/[slug]/+page.svelte"]
        R_ART_IDX["articles/+page.svelte"]
        R_ART["articles/[slug]/+page.svelte"]
        R_CAL["calendar/+page.svelte"]
        R_MAP["map/+page.svelte"]
        R_API["api/ask/+server.ts"]
    end

    subgraph Components["Svelte 5 Components (src/lib/components/)"]
        C_HDR["Header.svelte"]
        C_THM["ThemeToggle.svelte"]
        C_FTR["Footer.svelte"]
        C_BC["Breadcrumbs.svelte"]
        C_CCARD["CategoryCard.svelte"]
        C_ACARD["ArticleCard.svelte"]
        C_TOC["TableOfContents.svelte"]
        C_ARTL["ArticleLayout.svelte"]
        C_SRCH["SearchBar.svelte"]
        C_EXPL["ExploreSpotlight.svelte"]
        C_CAL["AcademicCalendar.svelte"]
        C_MAP["CampusMap.svelte + campus-map/*"]
        C_ASK["AskPanel.svelte"]
    end

    subgraph ServerAndDomain["Server Loader & Pure Domain Modules"]
        S_CNT["lib/server/content.ts (Vite ?raw glob + gray-matter + marked + zod)"]
        D_CORE["lib/articles.ts, search.ts, ask.ts, calendar.ts, map-search.ts, seo.ts"]
        D_DATA["data/categories.ts, server/data/campus-map.ts, server/data/academic-calendar.ts"]
    end

    R_LAY --> C_HDR
    R_LAY --> C_FTR
    C_HDR --> C_SRCH
    C_HDR --> C_THM

    R_HOME --> C_SRCH
    R_CAT --> C_BC
    R_CAT --> C_ACARD
    R_ART --> C_ARTL
    C_ARTL --> C_BC
    C_ARTL --> C_TOC
    C_ARTL --> C_ACARD
    R_CAL --> C_CAL
    R_MAP --> C_MAP
    R_LAY --> C_ASK
    C_ASK --> R_API

    S_CNT --> D_CORE
    C_MAP --> D_DATA
    C_CAL --> D_DATA
```

### 4.2 Module and component responsibilities

| Component / module | Layer | Props / inputs | Responsibilities |
| :--- | :--- | :--- | :--- |
| `src/app.html` | Root HTML shell | SvelteKit `%sveltekit.head%` / `%sveltekit.body%` | Loads no-flash theme bootstrap script, favicons, and root document attributes. |
| `src/routes/+layout.svelte` | Root SvelteKit layout | `children` snippet + route metadata from `page.data` | Renders skip-to-content link, `<Header />`, `<main>`, and `<Footer />`, plus global CSS and font preloads. |
| `src/lib/components/SeoHead.svelte` | Svelte 5 component | `title`, `description`, `canonicalUrl`, `ogType`, `ogImageUrl`, `ogImageAlt`, `articleMeta?`, `noindex?`, `jsonLd?` | Renders `<svelte:head>` title, description, canonical link, Open Graph (`og:*`, `article:*`), Twitter cards, robots meta, and safe serialized JSON-LD scripts. |
| `src/lib/components/ArticleLayout.svelte` | Svelte 5 component | `article`, `html`, `categoryMeta`, `headings`, `relatedArticles` | Composes `<Breadcrumbs />`, article metadata header, responsive grid pairing `{@html html}` prose with `<TableOfContents />`, optional Source card, unofficial verification notice, and up to 3 sibling `<ArticleCard />` items. |
| `src/lib/components/Header.svelte` | Svelte 5 component | `activeCategory?`, `activeNav?`, `headerSearchShortcut?` | Renders brand gear logo (`/`), primary navigation links (`Home`, `Explore`, `About Geary`, `Contribute`), compact `<SearchBar variant="header" />`, `<ThemeToggle />`, and accessible mobile menu drawer. |
| `src/lib/components/ThemeToggle.svelte` | Svelte 5 component | None | Renders accessible color theme menu (`Light`, `Dark`, `System default`) synced with `localStorage` (`geary-theme`) and `src/app.html` bootstrap. |
| `src/lib/components/Footer.svelte` | Svelte 5 component | None | Renders global footer copyright and legal links (`/terms`, `/privacy`). |
| `src/lib/components/Breadcrumbs.svelte` | Svelte 5 component | `items: Array<{ label: string; href?: string }>` | Renders semantic breadcrumb trail linking parent routes and marking the current page (`aria-current="page"`). |
| `src/lib/components/CategoryCard.svelte` | Svelte 5 component | `category: CategoryMeta`, `count: number`, `previewArticles` | Renders category summary card with icon, article count, up to 3 preview links, and category route link. |
| `src/lib/components/ArticleCard.svelte` | Svelte 5 component | `article`, `categoryMeta?`, `showCategoryBadge?` | Renders scannable article link card with title and 2-line body preview. |
| `src/lib/components/TableOfContents.svelte` | Svelte 5 component | `headings: MarkdownHeading[]`, `mode: 'desktop' \| 'mobile'` | Filters `depth === 2 \|\| depth === 3`; renders nothing when `< 2` headings exist; outputs sticky sidebar (`desktop`) or `<details>` disclosure (`mobile`). |
| `src/lib/components/SearchBar.svelte` | Svelte 5 component | `variant: 'hero' \| 'header'`, `enableGlobalShortcut?: boolean` | Lazily fetches and caches `/search-index.json` in module memory; calls `filterAndRankArticles` (`src/lib/search.ts`); manages keyboard navigation, outside-click dismissal, zero-match category pills, and fetch-error fallback UI. |
| `src/lib/components/ExploreSpotlight.svelte` | Svelte 5 component | `items`, `initialDateKey`, `groupSize = 3`, `groupCount = 3` | Legacy component; the current home hero does not render featured articles. |
| `src/lib/components/AcademicCalendar.svelte` | Svelte 5 component | `events` prop loaded via `/calendar/+page.ts` from `GET /api/v1/calendar` | Renders the searchable, category-filterable AY 2026–2027 BulSU Academic Calendar grouped by month on `/calendar`, with sticky filter bar, month jump nav, `/` & `Ctrl/Cmd+K` shortcut, and floating back-to-top button. |
| `src/lib/components/CampusMap.svelte` | Svelte 5 component | `map` prop loaded via `/map/+page.ts` from `GET /api/v1/map` | Renders the full-bleed interactive 2D BulSU Malolos SVG schematic, floating search (`campus-map/CampusMapSearch.svelte`), desktop card / mobile bottom-sheet inspector (`campus-map/BuildingInspector.svelte`), and pan/zoom viewport state (`campus-map/viewport.svelte.ts`). |
| `src/lib/server/content.ts` | Server content module | Bundled `src/content/articles/**/*.md` via Vite `?raw` glob | Parses YAML frontmatter (`gray-matter`), validates via `articleSchema` (`zod`), compiles GFM Markdown + unique heading IDs (`marked`), extracts `headings` and plain-text `preview`, and exposes `getAllArticles()`, `getArticleBySlug()`, and `buildSearchIndex()`. |
| `src/lib/search.ts` | Pure TypeScript module | `items: SearchIndexItem[]`, `query: string` | Normalizes queries and scores multi-term literal substring matches (`title` > `headings` > `preview`/`categoryLabel`). |
| `src/lib/articles.ts` | Pure TypeScript module | Articles list | Subcategory grouping, daily deterministic shuffle/partitioning (`getDailyItemGroups`), sibling selection, preview extraction, and UTC date formatting. |
| `src/lib/calendar.ts` | Pure TypeScript module | Calendar events, filters, query | Multi-category filtering, multi-token search, and chronological month grouping for `/calendar`. |
| `src/lib/map-search.ts` | Pure TypeScript module | Campus map buildings/locations, query | Location/building search, floor partitioning/grouping, and clamped SVG viewBox pan/zoom math. |
| `src/lib/ask.ts` | Pure TypeScript module | `items: AskIndexItem[]`, `query: string`, `sources: AskSource[]` | Implements ask-corpus chunking (`buildAskChunks`), client-side evidence retrieval (`retrieveAskSources` + evidence threshold), grounded prompt construction (`buildAskMessages`), and answer/citation parsing (`parseCitedAnswer`) — all unit-testable without Svelte or the Workers runtime. |
| `src/routes/ask-index.json/+server.ts` | SSR JSON endpoint | Cached parsed articles | Serializes `SW-INT-07` `AskIndexItem[]` to `/ask-index.json` with CDN cache headers. |
| `src/lib/components/AskPanel.svelte` | Svelte 5 floating chat widget | `siteOrigin` / layout mount (`+layout.svelte`) | Renders the global bottom-right **Ask Geary** launcher (Geary logo icon, closed by default with `1` unread badge and hardcoded `"Hi! What can I help you with?"` greeting) and chat drawer; lazily fetches `/ask-index.json`, runs `retrieveAskSources`, `POST`s to `/api/ask` when evidence suffices, and renders cited answers + fallbacks. |
| `src/routes/api/ask/+server.ts` | SvelteKit server route | `SW-INT-08` request, `platform.env.AI` | Validates and bounds the payload, builds the grounded prompt via `src/lib/ask.ts`, calls Workers AI (`AI.run`), returns `{ answer }` or `NOT_COVERED`; stores nothing, sets no cookies. |
| `src/lib/seo.ts` | Pure TypeScript module | Route metadata & origin | Canonical origin resolution and XSS-safe JSON-LD builders (`WebSite`, `BreadcrumbList`, `Article`). |

## 5. Configuration and module contracts

### 5.1 Framework configuration (`vite.config.ts`)

- **`vite.config.ts`:** Configures `validateArticlesPlugin()` (fail-fast Zod validation of all `src/content/articles/*.md` on build), `tailwindcss()` (`@tailwindcss/vite`), and `sveltekit({ adapter })` with `@sveltejs/adapter-vercel` (`runtime: 'nodejs22.x'`, SvelteKit 3 unified Vite config without `svelte.config.js`).
- **Subpath imports (`package.json`):** Uses `#lib/*` (`./src/lib/*`) per SvelteKit 3 conventions.
- **Origin resolution (`src/lib/seo.ts`):** Reads `PUBLIC_SITE_URL`, falls back to `VERCEL_PROJECT_PRODUCTION_URL` / `VERCEL_URL` / incoming request `url.origin`, and defaults to `https://geary.bulsu.tools` in `bulsutools` deployments.
- **CDN cache headers (`src/lib/server/cache.ts`):** Shared `CACHE_CONTROL_HEADER = 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400'` applied across SSR page loaders and `/search-index.json`, `/sitemap.xml`, and `/robots.txt`.

### 5.2 TypeScript and Zod data contracts

Article, document, directory collection, calendar event, and map location records store verification metadata: nullable `verified_by`, `last_verified_at`, `review_interval_days`, `volatility`, `verification_source`, `verification_status`, and `valid_until`. Freshness scores are calculated at read time from the last verification date and the resource review interval. They are not stored. A missing verification date leaves the score unknown. Content edits do not change verification timestamps. Maintainers verify a record without editing its content, and each verification is appended to `verification_history`. Open review flags in `review_flags` can require attention independently of the score. When an editor enables verification, the server stores a snapshot of the authenticated account's profile name (or an admin's GitHub username when no name is set); editor emails are never used as the public name. Public pages may show the last verified date and verifier name. They do not show freshness scores. Confirmed outdated, expired, superseded, or disputed records, and consequential pages without a recorded verification, show a notice. `/admin/health` consolidates review urgency across the standalone resource domains without copying their content into Directories.

Migration `0035_resource_freshness` adds the verification columns, `verification_history`, and `review_flags`. It marks a record verified only when `verified_by` is already present, assigns default volatility, and leaves `last_verified_at` empty so creation and update timestamps are not treated as verification dates. A legacy verifier name without a recorded verification date does not produce a freshness score and is not shown as a public verification. Freshness stays unknown until a maintainer records a verification. Directory freshness is tracked on the collection. Guide, document, and directory editors expose the review panel. Calendar events and map locations open the same panel from `/admin/review/[type]/[id]`, and Resource Health links there for every resource type. Content saves do not rewrite `last_verified_at`. The MCP `get_freshness` tool still reports the oldest content `updatedDate` and is separate from this review score.

Review intervals default from volatility: very high 14 days, high 30, moderate 90, low 180, very low 365, and static records are exempt from time decay. A custom `review_interval_days` overrides the volatility default. The score is `max(0, min(100, 100 - 50 * daysSinceVerification / reviewIntervalDays))`. Administrative classes are Fresh above 75, Upcoming review above 50 through 75, Review required above 25 through 50, High-priority review above 0 through 25, Critical review at 0, and Unverified when no score exists. Confirmed outdated, expired, superseded, and disputed states stay separate from those classes. Dashboard averages include only records with a numeric score and exclude static and unverified records, whose counts are reported separately. Maintenance priority ranks confirmed reliability problems, student impact, open flags, overdue duration, and then freshness. Review flags cover reported inaccuracies, source changes, superseding policies, expiration, dependency changes, and unavailable sources. A flag asks for investigation and does not by itself mark a record outdated. Dependency flags follow explicit directory relationships and do not copy freshness scores between resources.

Remaining limits: community reports and source checks still depend on a maintainer or an existing contribution record; the system does not crawl official sites. Calendar and map content editors link to the review page rather than embedding the full panel in the graphical workspace. After migration, most existing records remain unscored until a maintainer verifies them.

Campus map markers share the `map_gates` table. Its `kind` defaults to `gate` for existing markers and distinguishes `building-entrance` markers, which the map editor can place and the public map displays with a smaller blue marker.

#### `src/data/categories.ts`

Single source of truth imported by Zod schemas, routes, navigation components, and `buildSearchIndex()`:

```ts
export const CATEGORY_SLUGS = [
  'enrollment',
  'academics',
  'documents',
  'scholarships',
  'policies',
  'organizations',
  'campus',
] as const;

export type CategorySlug = (typeof CATEGORY_SLUGS)[number];

export interface CategoryMeta {
  slug: CategorySlug;
  title: string;
  description: string;
  icon: string;
  order: number;
}
```

#### `src/lib/content-schema.ts` (Zod article schema)

Article frontmatter requires a nonempty `title`, normalized `category`, and `updatedDate`. It optionally accepts `categoryIcon`, `source`, `sourceUrl`, and a `sources` array. Source URLs use HTTP or HTTPS. The source file defines the authoritative schema; there is no wizard frontmatter.

#### `src/routes/search-index.json/+server.ts`

Edge-cached SSR `GET` endpoint returning JSON conforming to `SearchIndexItem[]`:

```ts
export interface SearchIndexItem {
  slug: string;
  title: string;
  preview: string;
  category: CategorySlug;
  categoryLabel: string;
  headings: string[];
}
```

#### `src/lib/ask.ts` (Ask corpus, retrieval & prompt contracts)

```ts
export interface AskIndexChunk {
  id: string;
  text: string; // Markdown passage, <= ~1,400 chars
}

export interface AskIndexItem {
  slug: string;
  title: string;
  excerpt: string;
  category: CategorySlug | 'geary';
  categoryLabel: string;
  headings: string[];
  updatedDate: string; // YYYY-MM-DD
  url: string; // /guides/<slug>
  chunks: AskIndexChunk[];
}

export interface AskSource {
  n: number; // 1-based citation index matching [n] markers
  slug: string;
  title: string;
  url: string;
  categoryLabel: string;
  updatedDate: string;
  excerpt: string;
  text: string; // retrieved chunk passage
}

export function buildAskChunks(body: string, maxChars?: number): AskIndexChunk[];
export function retrieveAskSources(
  items: readonly AskIndexItem[],
  query: string,
  options?: { maxSources?: number; maxPerArticle?: number },
): AskSource[];
export function hasAnswerableEvidence(sources: readonly AskSource[]): boolean;
export function buildAskMessages(
  query: string,
  sources: readonly AskSource[],
): Array<{ role: 'system' | 'user'; content: string }>;
export type AnswerSegment =
  | { type: 'text'; text: string }
  | { type: 'citation'; n: number; url: string; title: string };
export function parseCitedAnswer(
  raw: string,
  sources: readonly AskSource[],
): { status: 'answered' | 'not-covered'; segments: AnswerSegment[] };
```

#### `src/routes/ask-index.json/+server.ts`

Edge-cached SSR `GET` endpoint returning JSON conforming to `AskIndexItem[]` (`SW-INT-07`). Items include article passages, the About, Terms, and Privacy pages, calendar events, and campus locations. Each item carries `slug`, `title`, `excerpt`, `category`, `categoryLabel`, `headings`, `updatedDate`, `url`, and `chunks` produced by `buildAskChunks()` in `src/lib/ask.ts`. Pages without an update date use an empty `updatedDate`. The API accepts article, information page, calendar, and map source URLs.

#### `src/routes/api/ask/+server.ts`

Stateless SSR `POST` endpoint (`SW-INT-08`) that validates `{ query, sources, history? }`, builds the grounded citation prompt via `buildAskMessages()` in `src/lib/ask.ts`, invokes Cloudflare Workers AI through `platform.env.AI` (`@cf/meta/llama-3.3-70b-instruct-fp8-fast` or configured equivalent), and returns `{ answer }` or `{ error }`. Stores nothing, sets no cookies, and responds `503` when the `AI` binding is absent and `502` on upstream failure.

#### `src/routes/corpus.json/+server.ts`

Edge-cached SSR `GET` endpoint exporting the full article corpus (`SW-INT-05`) consumed by the MCP Worker. Each record carries `slug`, `title`, `category`, `categoryLabel`, ISO `updatedDate`, `preview`, resolved `sources`, and `content` — the raw `.md` file bytes (frontmatter plus body) captured via Vite `import.meta.glob('...', { query: '?raw' })` so `get_article` returns source-identical Markdown. The payload embeds the `CATEGORIES` registry for label resolution.

#### `mcp/` — Read-only MCP Worker (`F-07`)

Optional Cloudflare Worker (`mcp/worker.ts`, configured by `mcp/wrangler.toml`) exposing the handbook to MCP clients over Streamable HTTP JSON-RPC (`SW-INT-06`). It fetches and caches `/corpus.json` once per isolate (`CORPUS_URL`/`SITE_URL` vars, default `https://geary.bulsu.tools`), then serves four read-only tools — `search_articles`, `get_article`, `list_categories`, `get_freshness` — implemented as pure functions in `mcp/corpus.ts`. No auth, no state, no site-code imports.

### 5.3 External runtime integrations

Geary stores content and contributions in Turso and uses Umami for analytics. `POST /api/ask` is a stateless SvelteKit server route that relays the question and retrieved public article excerpts to Cloudflare Workers AI (`platform.env.AI` binding on Cloudflare deployments; model `@cf/meta/llama-3.3-70b-instruct-fp8-fast` or configured equivalent) and returns the answer text; it stores nothing, sets no cookies, and returns `503` when the `AI` binding is unconfigured. Retrieval itself is client-side literal-token matching over `/ask-index.json`, so no embeddings index, Vectorize database, or paid API plan is required. The optional `mcp/` Cloudflare Worker is a separate read-only deployable that serves only the `/corpus.json` endpoint; it is not part of the site route tree and holds no credentials. The `/contribute` form accepts validated community submissions after server-side Cloudflare Turnstile verification. Records are stored privately in Turso and reviewed via `/admin/contributions` and private detail pages at `/admin/contributions/[id]`; only administrators may delete them. Guide, document, and directory edit suggestions use the same action and verification. Optional form fields `contextType`, `contextSlug`, and `improvement` identify the contextual submission. Legacy `guideSlug` submissions remain supported. The server resolves the title from the appropriate repository and stores the title, type, slug, and page path as a readable prefix in the contribution message, with type `correction`. Detail pages share the contribution dialog and prompt, and Turnstile rendering is shared with the Contribute page.

Document office selections store BulSU Offices record IDs in the document summary, procedure steps, and issuing-office metadata. Legacy office labels and saved map addresses remain readable.

## 6. Project directory structure

```text
geary/
├── .github/
│   └── workflows/
│       └── ci.yml                   # PR & push CI pipeline (check, unit tests, build)
├── docs/                            # Authoritative ISO-aligned project specifications
│   ├── ARCHITECTURE.md              # This Software Architecture Document
│   ├── API.md                       # Public /api/v1/* endpoint reference
│   ├── TESTING.md                   # ISO 25010 / 29148 Lean Verification & Testing Spec, including ACRE (`TC-UNIT-11`)
│   ├── DESIGN_SYSTEM.md             # ISO 25010 / WCAG 2.1 Design System Specification
│   └── WRITING_FRAMEWORK.md         # Editorial, tone & humanizer writing standard
├── AGENTS.md                        # Repository agent development instructions
├── README.md                        # Contributor quickstart, commands & spec index
├── package.json                     # Project dependencies & scripts (dev, check, build, preview, test)
├── bun.lock                         # Bun deterministic dependency lockfile
├── bunfig.toml                      # Scopes `bun test` strictly to tests/unit/
├── playwright.config.ts             # Playwright E2E/Axe config (webServer -> vite preview)
├── vite.config.ts                   # Vite 8 + Tailwind v4 + SvelteKit 3 + @sveltejs/adapter-vercel
├── tsconfig.json                    # Strict TypeScript config extending $app/tsconfig
├── static/                          # Static assets served from site root (favicons, logos, OG image, banners)
│   ├── apple-touch-icon.png
│   ├── favicon-48x48.png
│   ├── favicon-96x96.png
│   ├── favicon.ico
│   ├── favicon.svg
│   ├── geary-logo-dark.svg
│   ├── geary-logo-light.svg
│   ├── googled56ea9e672e7afb1.html
│   ├── og-image.png
│   └── santa-hat.png
├── scripts/                         # Local DB & MCP maintenance scripts (`migrate-db.ts`, `seed-db.ts`, `mcp-admin.ts`)
├── drizzle/                         # Drizzle ORM SQL migrations (0000–0003)
├── tests/                           # Unit & Playwright E2E/Axe/security verification suites
│   ├── unit/
│   │   ├── admin.test.ts            # Admin validation, RBAC helpers & slug/audit logic
│   │   ├── articles.test.ts         # Subcategory grouping, previews, daily spotlight & UTC dates
│   │   ├── ask.test.ts              # Ask chunking, retrieval, prompt & citation parsing
│   │   ├── calendar.test.ts         # AY 2026-2027 calendar dataset, filtering & month grouping
│   │   ├── content.test.ts          # Zod frontmatter validation & Markdown compilation + headings
│   │   ├── map-editor.test.ts       # Graphical SVG campus map editor shapes, transforms & serialization
│   │   ├── map-search.test.ts       # Campus map search, directory integrity & viewBox math
│   │   ├── mcp.test.ts              # MCP corpus tools & JSON-RPC dispatch (F-07)
│   │   ├── search.test.ts           # Query scoring & pure buildSearchIndex() contract (< 100 KB)
│   │   ├── security.test.ts         # Auth session HMAC, RBAC & CSRF/redirect security invariants
│   │   └── seo.test.ts              # JSON-LD builders & XSS-safe serialization
│   └── e2e/
│       ├── security.spec.ts         # Playwright auth/RBAC/CSRF & /admin protection suite
│       └── smoke.spec.ts            # Playwright + Axe smoke, SEO, TOC, overflow, dark mode & 404 tests
├── mcp/                             # Optional read-only MCP Worker (F-07, SW-INT-06)
│   ├── worker.ts                    #   Streamable HTTP JSON-RPC fetch handler + corpus cache
│   ├── corpus.ts                    #   Pure tool logic: search/get_article/list_categories/get_freshness
│   └── wrangler.toml                #   Worker config (geary-mcp, workers.dev, SITE_URL var)
└── src/
    ├── app.html                     # Root HTML shell with synchronous theme bootstrap
    ├── hooks.server.ts              # Session cookie verification, locals.user & /admin auth guard
    ├── styles/
    │   └── global.css               # Tailwind v4 import, design tokens & scoped prose styles
    ├── content/
    │   └── articles/                # UTF-8 handbook-verified Markdown articles
    ├── data/
    │   └── categories.ts            # Canonical 7-category registry & lookup helpers
    ├── lib/
    │   ├── articles.ts              # Subcategory grouping, daily spotlight & sibling article helpers
    │   ├── ask.ts                   # Ask corpus chunking, retrieval, prompt & citation parsing
    │   ├── calendar.ts              # Calendar category/search filtering & month grouping
    │   ├── content-schema.ts        # Zod article frontmatter & source schemas
    │   ├── map-editor.ts            # Pure SVG shape/transform/serialization helpers for /admin/map
    │   ├── map-search.ts            # Office/building lookup & viewBox math helpers for /map
    │   ├── search-shortcut.ts       # Shared `/` and `Ctrl/Cmd+K` global shortcut binder
    │   ├── search.ts                # Pure query normalization & weighted scoring engine
    │   ├── seo.ts                   # Pure JSON-LD builders & canonical origin resolution
    │   ├── server/
    │   │   ├── api.ts               # Shared JSON/CORS/cache response helpers for /api/v1/*
    │   │   ├── auth.ts              # GitHub OAuth, Web Crypto HMAC sessions & role resolution
    │   │   ├── cache.ts             # Shared CDN Cache-Control header constants
    │   │   ├── cache-purge.ts       # In-memory ask-index reset + optional Cloudflare zone purge
    │   │   ├── content.ts           # Vite ?raw glob + gray-matter + zod + marked loader + buildSearchIndex()
    │   │   ├── markdown.ts          # Pure Markdown parser + heading slug extractor (unit-testable)
    │   │   ├── db/                  # Drizzle ORM schema + Turso/libSQL client (schema.ts, index.ts)
    │   │   ├── repositories/        # DB-backed query & admin CRUD loaders (articles.ts, calendar.ts, map.ts, admin.ts)
    │   │   └── data/                # Seed source datasets (academic-calendar.ts, campus-map.ts)
    │   └── components/
    │       ├── AcademicCalendar.svelte
    │       ├── AdminArticleEditor.svelte # Split-pane /admin article editor (metadata + Milkdown)
    │       ├── AskPanel.svelte       # Cited Q&A panel for the floating widget (lazy /ask-index.json + /api/ask)
    │       ├── ArticleCard.svelte
    │       ├── ArticleLayout.svelte
    │       ├── Breadcrumbs.svelte
    │       ├── CampusMap.svelte
    │       ├── CategoryCard.svelte
    │       ├── ClearanceWizard.svelte
    │       ├── ExploreSpotlight.svelte
    │       ├── Footer.svelte
    │       ├── Header.svelte
    │       ├── MilkdownEditor.svelte # Milkdown WYSIWYG Markdown editor with table controls
    │       ├── SearchBar.svelte
    │       ├── SeoHead.svelte
    │       ├── TableOfContents.svelte
    │       ├── ThemeToggle.svelte
    │       └── campus-map/          # CampusMapSearch.svelte, BuildingInspector.svelte, viewport.svelte.ts
    └── routes/
        ├── +layout.svelte           # Global shell (Header, main, Footer) + theme/route coordination
        ├── +error.svelte            # Branded HTTP 404 recovery page with SearchBar & categories (`noindex`)
        ├── +page.svelte             # Home portal (hero search and quick links)
        ├── articles/
        │   ├── +page.server.ts      # 7-category counts & previews + CDN Cache-Control
        │   ├── +page.svelte         # Student Guides Articles & categories directory page categories directory page (7 CategoryCards)
        │   └── [slug]/
        │       ├── +page.server.ts  # Article resolver, compiled HTML, headings, related + Cache-Control
        │       └── +page.svelte     # Individual Markdown article page
        ├── calendar/
        │   ├── +page.server.ts      # Cache-Control header setup
        │   └── +page.svelte         # Interactive AY 2026-2027 BulSU Academic Calendar
        ├── categories/
        │   └── [slug]/
        │       ├── +page.server.ts  # Category resolver & grouped articles + Cache-Control
        │       └── +page.svelte     # Subcategory-grouped category directory page
        ├── contribute/
        │   ├── +page.server.ts
        │   └── +page.svelte         # Community submission form and Turnstile verification
        ├── map/
        │   ├── +page.server.ts
        │   └── +page.svelte         # Full-viewport interactive 2D BulSU Malolos Campus Map
        ├── ask/
        │   ├── +page.svelte         # Ask-the-handbook Q&A page hosting AskPanel.svelte
        ├── privacy/
        │   ├── +page.server.ts
        │   └── +page.svelte         # Privacy Policy page
        ├── terms/
        │   ├── +page.server.ts
        │   └── +page.svelte         # Terms of Service & unofficial disclaimer page
        │   ├── +page.server.ts      # Wizard request aggregation via getWizardRequests()
        ├── robots.txt/
        │   └── +server.ts           # Edge-cached robots.txt referencing sitemap.xml
        ├── search-index.json/
        │   └── +server.ts           # Edge-cached JSON search payload from buildSearchIndex()
        ├── ask-index.json/
        │   └── +server.ts           # Edge-cached ask corpus payload (SW-INT-07) for Ask Geary
        ├── corpus.json/
        │   └── +server.ts           # Edge-cached article corpus payload for the MCP Worker (F-07)
        ├── admin/                   # Protected /admin dashboard (GitHub OAuth, CRUD, audit logs, users)
        ├── api/
        │   ├── ask/
        │   │   └── +server.ts       # Stateless POST /api/ask -> Workers AI cited answers
        │   └── v1/
        │       ├── calendar/
        │       │   └── +server.ts   # Public GET /api/v1/calendar (?category, ?month, ?q)
        │       └── map/
        │           ├── +server.ts   # Public GET /api/v1/map (?q, ?category, ?building)
        │           └── buildings/[id]/
        │               └── +server.ts # Public GET /api/v1/map/buildings/[id]
        └── sitemap.xml/
            └── +server.ts           # Edge-cached XML sitemap listing all canonical routes
```

### Foundation Week booth directory

The temporary ALABFest 2026 directory at `/booths` is disabled after the event; the route displays a noindex event-ended message. Its page and booth data remain available for reuse; `BOOTH_DIRECTORY_ENABLED` in `src/lib/event-config.ts` controls the directory, navigation, home link, and Ask Geary sources. When enabled, the directory provides search, filters, and area links to the campus map.
