# Geary roadmap

Planned and shipped work for Geary. Unshipped items are ideas whose scope, order, and implementation are not yet decided.

## Remaining

### Academic Calendar workspace

- [x] Phase 1 — Use the viewport below Geary navigation, replace the permanent details panels, and verify the shared grid, toolbar, and navigation.
- [x] Phase 2 — Add synchronized sidebar navigation, contextual popovers, expandable search, and event lanes that respond to available height.
- [x] Phase 3 — Add mobile swipe navigation and month, filter, date, and event sheets with accessible dismissal and focus.
- [x] Phase 4 — Add Schedule, check resource links, run repository and browser verification, and capture responsive screenshots.

Local verification covered four-, five-, and six-week months, overlapping and cross-month events, touch and keyboard navigation, both themes, and viewports from 320px to 1920px. The Vercel and Cloudflare builds passed with 135 unit tests and 30 browser checks passing. The two Ask Geary checks were skipped because the feature is disabled.

### Interactive article components

Explore embedding approved interactive components, such as checklists or calculators, within Markdown articles. Define an authoring format that works with the Milkdown editor, renders accessible components in Geary’s style, and preserves article security. Consider how existing stored article HTML would be updated to support the format.

### Cloudflare edge configuration (requires `bulsu.tools` zone access)

- **WAF Rate Limiting rules (`ENG-SEC-001`):** Add edge rate limiting in the Cloudflare dashboard so floods are blocked before Workers or Turso execute:
  - `POST /api/ask`: `20 req / 1 min` per IP → `429`
  - `GET /api/v1/*`: `120 req / 1 min` per IP → `429`
  - `POST /contribute`: conservative per-IP submission cap alongside Turnstile
- **Cache Rule for `/api/v1/*`:** Set *Eligible for cache* with *Use cache-control header if present* (`s-maxage=3600`, `stale-while-revalidate=86400`) on `geary.bulsu.tools/api/v1/*` so cache hits serve from Cloudflare's CDN POPs globally alongside the Worker Cache API (`caches.default`).
- **Precomputed directory catalog cache (optional at >2,000 records):** `GET /api/v1/directories` already uses a grouped count query instead of full record hydration; revisit only if `directory_records` grows dramatically.


## Shipped


### Geary API (shipped)

Public read-only JSON endpoints under `/api/v1` (`directories`, `map`, `calendar`) backed by Turso/Drizzle, with weak `ETag`/`304`, Workers Cache API (`caches.default`), query caps, per-isolate rate limiting, and interactive documentation at `/api`.

### Database (shipped)

Turso (libSQL) + Drizzle ORM schema and migrations (`src/lib/server/db/`, `drizzle/`) replacing static repository files for articles, calendar events, campus map data, and admin users/sessions.

### Admin dashboard (shipped)

Authenticated `/admin` dashboard with GitHub OAuth, RBAC (`admin` / `editor`), Milkdown WYSIWYG article editor, modal academic calendar editor, graphical SVG campus map editor, and user provisioning.

