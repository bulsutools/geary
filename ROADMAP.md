# Geary roadmap

Planned and shipped work for Geary. Unshipped items are ideas whose scope, order, and implementation are not yet decided.

## Remaining

### Content freshness report

Integrate a content freshness report directly into Geary. Make it visible to readers so they can see how current the information is and understand where it may need attention. Decide what the report measures and how it communicates freshness during planning.

### Official verification

Explore a way for people from BulSU, reputable figures, or student councils to verify information in articles, academic calendar events, and campus map locations. Show verification in a way that helps readers understand who verified information and what was reviewed. Decide the verification process and how it stays current during planning.

## Shipped

### Geary API (shipped)

Public read-only JSON endpoints under `/api/v1` (`articles`, `calendar`, `campus-map`, `search`, `health`) backed by Turso/Drizzle.

### Database (shipped)

Turso (libSQL) + Drizzle ORM schema and migrations (`src/lib/server/db/`, `drizzle/`) replacing static repository files for articles, calendar events, campus map data, and admin users/sessions.

### Admin dashboard (shipped)

Authenticated `/admin` dashboard with GitHub OAuth, RBAC (`admin` / `editor`), Milkdown WYSIWYG article editor, modal academic calendar editor, graphical SVG campus map editor, and user provisioning.

