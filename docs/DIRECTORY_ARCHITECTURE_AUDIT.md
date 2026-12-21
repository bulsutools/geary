# Directory architecture audit and implementation plan

## Scope and baseline

The implementation starts from the working tree on branch `codex/resource-relationship-authoring`. It contains substantial uncommitted editor, directory, resource card, and map changes. Those changes are part of the baseline. The campus map compliance audit is a separate artifact.

## Current architecture

| Area | Evidence and current responsibility | Migration consequence |
| --- | --- | --- |
| Directory collections | `src/lib/server/repositories/directories.ts`, `directory_collections`, `directory_records` | Collection metadata and configurable tables are reusable. Known collections have typed Zod validation. Custom records use validated JSON cells. |
| Documents | `repositories/documents.ts`, `documents`, `document-schema.ts` | Preserve the typed document table, stable slug, files, external resources, procedures, FAQs, sources, verification, and legacy redirects. |
| Campus map | `repositories/map.ts`, `map_buildings`, `map_locations`, `map_colleges`, `map_parks`, `map_gates`, `map_config` | Retain typed geometry and coordinates. Walkways currently live in ordered JSON path arrays and lack persistent IDs. Building IDs and composite location IDs must survive. |
| Calendar | `repositories/calendar.ts`, `calendar_events`, `calendar_meta` | Retain stable event IDs, legacy display dates, categories, lifecycle, academic cycle, source metadata, and timezone behavior. Dates may be ranges, disjoint dates, or TBA. |
| Editorial | `articles`, `repositories/articles.ts`, `guide-card-resolution.ts` | Guides remain independent. Inline cards use existing public URLs and resolve against a SQL resource catalog. |
| Relationships | `cross_feature_relationships`, `geary-resource-catalog.ts`, `document-offices.ts` | Preserved legacy rows have no foreign keys. Current office/map resolution mixes saved IDs and name matching. Document issuer references and map parent references provide migration inputs. |
| Admin | `repositories/admin.ts`, `routes/admin/*` | Existing role-protected typed CRUD, audit logging, and cache invalidation are reusable. Directory and specialized editors must share those writes. |
| Public APIs | `routes/api/v1/map/*`, `routes/api/v1/calendar` | Keep payloads, IDs, query filters, CORS, cache headers, and error behavior. |
| Search | `routes/search-index.json` | Independently assembles guides, documents, directory records, map features, and calendar events. Adding directory presentations must avoid duplicate entity hits. |
| Ask Geary | `routes/ask-index.json`, `lib/server/ask/*` | Retrieves guides and each structured domain. Preserve source URLs, evidence text, provenance, and public-only boundary. |
| Contributions | `routes/contribute/+page.server.ts`, `contributions` | Existing contextual submissions resolve guide/document/directory slugs. Extend record context to canonical identifiers without exposing private submissions. |
| Verification | `freshness.ts`, typed tables and collection metadata | Documents and collections have verification snapshots. Calendar and map source data have different metadata. Preserve present values and add metadata only where needed. |
| Caches | `cache.ts`, `cache-purge.ts`, `hooks.server.ts` | Writes clear the local Ask index and optionally purge Cloudflare. Authenticated responses and admin routes are private. CDN TTL remains a deployment freshness dependency. |
| Deployment | `drizzle.config.ts`, `scripts/migrate-db.ts`, CI, both adapters | SQLite/Turso migrations must be additive and work before seeding an empty database. No remote migration is part of validation. |
| Tests | `tests/unit`, `tests/e2e`, `docs/TESTING.md` | Existing tests cover typed CRUD, public API shapes, authorization, search, mobile map, directory tables, and resource cards. Add coverage for cross-editor consistency and migration integrity. |

## Physical architecture decision

Directories will own a registry of typed collections. Existing domain tables remain authoritative typed storage for their respective collections. A directory projection may adapt these tables for browsing but must never persist a second editable copy of their fields.

Shared identities and relationships use relational tables with stable keys and foreign keys. Typed tables keep their existing primary keys. Directory identity metadata references those keys, and synchronization must cover writes from every supported entry point. Graphical geometry, document content, and event dates remain typed and validated.

Existing collections remain available. The new collections are `main-campus-locations`, `university-documents`, and `academic-events`. Their public listings use the shared Directories shell with appropriate fields, filtering, details, and specialized presentation links.

## Dependencies and sequence

1. Record this audit, baseline checks, and phase gates before implementation.
2. Add typed collection registry, stable identity resolution, relationship constraints, migration journal entries, and canonical collection metadata. Retain original tables and IDs.
3. Move map reads under Directories ownership, add Campus Locations browsing and editing, preserve graphical editing and licensing. Give currently positional features persistent identities. Validate a rename and coordinate round trip.
4. Apply the same ownership to documents and calendar. Expose both collections and their typed editors. Preserve existing routes, redirects, APIs, calendar semantics, and guide resource URLs.
5. Integrate relation authoring and reverse discovery into record editors. Update search, Ask Geary, contributions, metadata, navigation, and invalidation without duplicating entity results.
6. Run migrations on representative populated and empty databases. Compare counts, IDs, source metadata, geometry, dates, and preserved relationship rows. Run unit, type, lint, migration, both adapter builds, browser, accessibility, and cross-feature journey checks. Reconcile documentation and remaining risks.

## Compatibility and recovery

Existing URLs and repository exports remain compatibility contracts. Typed data is retained in place. Additive schema migrations can be recovered by reverting application code while retaining new tables and columns. Before any destructive cleanup, export and verify the affected database, obtain explicit approval, and document restoration commands. Never run production cleanup as part of automated validation.

Existing inactive events stay private to authorized editors. Noninteractive map outlines retain their display behavior. Unresolved legacy relationships are preserved and reported rather than guessed or discarded.

## Risks and controls

- Directory JSON validation cannot safely represent geometry or calendar semantics. Use collection-specific schemas and editors.
- A projection added only to public listing would leave independent feature ownership in place. Move repository ownership and use the same writes.
- Runtime name matching cannot guarantee relationships. Replace it with saved canonical references and explicit authoring.
- Positional walkway IDs can change after deletion. Migrate paths to stable typed records before exposing them as reference targets.
- Legacy relationship rows can reference removed targets. Preserve rows and report unresolved endpoints during migration.
- Copying map data changes licensing scope. Preserve ODbL attribution and separate original directory information.
- Existing silent static fallbacks can hide database failures. Retain intentional bootstrapping compatibility while making canonical migration errors observable.
- Joining all records for collection counts or every map visit increases cost. Count in SQL and load requested collections or relationship summaries.
- API, index, admin, and MCP writes can bypass page editors. Enforce integrity at shared repository/database boundaries.

## Completion evidence

The progress document records phase gates and commands. Completion requires all six phases, validated consistency through both editor paths, preserved existing functionality, explicit unresolved-reference reporting, and current architecture and agent documentation.
