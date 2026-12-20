# Geary roadmap

Planned and shipped work for Geary. Unshipped items are ideas whose scope, order, and implementation are not yet decided.

## Remaining

### Academic Calendar workspace

- [x] Phase 1 — Use the viewport below Geary navigation, replace the permanent details panels, and verify the shared grid, toolbar, and navigation.
- [x] Phase 2 — Add synchronized sidebar navigation, contextual popovers, expandable search, and event lanes that respond to available height.
- [x] Phase 3 — Add mobile swipe navigation and month, filter, date, and event sheets with accessible dismissal and focus.
- [x] Phase 4 — Add Schedule, check cross-feature links, run repository and browser verification, and capture responsive screenshots.

Local verification covered four-, five-, and six-week months, overlapping and cross-month events, touch and keyboard navigation, both themes, and viewports from 320px to 1920px. The Vercel and Cloudflare builds passed with 135 unit tests and 30 browser checks passing. The two Ask Geary checks were skipped because the feature is disabled.

### Interactive article components

Explore embedding approved interactive components, such as checklists or calculators, within Markdown articles. Define an authoring format that works with the Milkdown editor, renders accessible components in Geary’s style, and preserves article security. Consider how existing stored article HTML would be updated to support the format.

### Official verification

Explore a way for people from BulSU, reputable figures, or student councils to verify information in articles, academic calendar events, and campus map locations. Show verification in a way that helps readers understand who verified information and what was reviewed. Decide the verification process and how it stays current during planning.

## Shipped

### Content freshness indicator (shipped)

Dynamic freshness indicator on `/articles/[slug]` (`Current`, `Check soon`, `Needs update` based on `updatedDate`, category, and fee/deadline claims) plus `/admin/articles` freshness filtering and one-click `Verify` action (`src/lib/freshness.ts`).

### Geary API (shipped)

Public read-only JSON endpoints under `/api/v1` (`articles`, `calendar`, `campus-map`, `search`, `health`) backed by Turso/Drizzle.

### Database (shipped)

Turso (libSQL) + Drizzle ORM schema and migrations (`src/lib/server/db/`, `drizzle/`) replacing static repository files for articles, calendar events, campus map data, and admin users/sessions.

### Admin dashboard (shipped)

Authenticated `/admin` dashboard with GitHub OAuth, RBAC (`admin` / `editor`), Milkdown WYSIWYG article editor, modal academic calendar editor, graphical SVG campus map editor, and user provisioning.

