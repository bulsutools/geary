# Geary roadmap

Planned and shipped work for Geary. Unshipped items are ideas whose scope, order, and implementation are not yet decided.

## Remaining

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

