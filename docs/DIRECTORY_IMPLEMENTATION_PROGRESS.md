# Directory architecture implementation progress

The objective and all six phases are defined in the user's directory-centric architecture request. The physical design and recovery approach are recorded in `DIRECTORY_ARCHITECTURE_AUDIT.md`.

| Phase | Status | Evidence |
| --- | --- | --- |
| 1. Architecture audit | Complete | Repository inspection across typed schemas, repositories, routes, editors, indexes, auth, contributions, cache invalidation, migrations, and tests |
| 2. Directory foundation | Complete | Typed collections, canonical identities, validated relationships |
| 3. Campus Map pilot | Pilot verified | Shared records and cross-editor consistency |
| 4. Documents and Calendar | Complete | Typed directory access, embedded directory editors, and public/API readback |
| 5. Administration and supporting systems | Complete | Relationship authoring, reverse discovery, deduplicated search/Ask indexes, canonical contributions, unresolved legacy reporting |
| 6. Validation and cleanup | Complete | Full unit, lint, type, schema, build, and browser E2E/accessibility checks |

## Working constraints

- Preserve the existing dirty working tree and campus compliance audit.
- Validate database migrations on isolated local files.
- Keep the current source tables and public IDs while establishing typed directory ownership.
- Obtain approval before destructive operations or irreversible production changes.

## Phase 1 gate

Baseline passed with 133 unit tests, lint, and zero type-check errors. Audit inspected the current dirty tree and read the configured database without changing it. The configured database had 26 buildings, 212 locations, 2 parks, 5 markers, 227 events, 13 documents, and 268 original directory records. Legacy relationship rows were inspected to establish their composite endpoint format.

## Phase 2 implementation

Added typed collection definitions, additive migration 0016, canonical identities synchronized by source-table triggers, constrained relationship storage, reverse lookup and validated writes, and typed directory projections. Existing map, calendar, and document repository exports now forward to the directory-owned modules. Editorial guides retain independent storage.

Validated an empty database and a copy of a populated local baseline. All original rows in the 12 audited source tables remained byte-equivalent after migration, including document JSON, geometry, dates, identifiers, and legacy relationships. The upgraded database had 800 canonical identities and no foreign-key violations. Unit coverage passed with 136 tests. Lint, type, migration check, and production build passed before the pilot started.

## Phase 3 in progress

Walkways now have an additive typed table and stable IDs, seeded from existing ordered paths. The graphical editor writes this canonical table through the shared admin repository. The original map config columns remain retained recovery data. Building, room, college, park, marker, and walkway records are available through Campus Locations. The directory editor reads and writes the same typed records as the graphical editor. Public building and location inspectors link back to canonical directory presentations.

Pending pilot gates include full browser cross-editor verification, stable walkway deletion/edit coverage, configured map attribution checks, and populated-upgrade checks including walkway geometry.

## Phase 3 gate

137 unit tests pass, including stable walkway IDs across shape edits and removal of an earlier path. Seven browser checks pass across resource cards, directory office editing, reciprocal map/directory navigation, metadata and coordinate updates through both editors, and mobile/desktop map attribution. Source geometry remains in typed storage and API payloads retain the existing arrays.

## Phase 4 gate

University Documents and Academic Events use the directory-owned typed repositories. The directory editor embeds the existing document and calendar editors and uses the same save implementations. Document slugs, legacy routes, event IDs, category filters, inactive event administration, source metadata, and public specialized URLs are preserved. Browser tests confirm edits through both the directory presentation and specialized editors reflect in public views and `/api/v1/*` payloads.

## Phase 5 implementation

- **Relationship authoring & reverse discovery:** `DirectoryRelationships` is embedded in directory record editors, `/admin/map`, `/admin/documents/[slug]`, and `/admin/calendar`, backed by `directory_entities` and `directory_relationships`. Public inspectors and detail pages (`DirectoryRelatedRecords`) render verified incoming and outgoing links.
- **Unresolved legacy reporting:** `listUnresolvedLegacyRelationships` inspects preserved `cross_feature_relationships` rows and surfaces any missing source or target endpoints on `/admin/directories` without guessing or discarding legacy data.
- **Search & Ask deduplication:** `/search-index.json` and `/ask-index.json` expose the structured collection entries while skipping duplicate per-record entries for `main-campus-locations`, `university-documents`, and `academic-events`.
- **Contributions:** `/contribute` resolves `canonicalEntityId` against public `directory_entities` and records it on saved contributions.

## Phase 6 validation

Verified against isolated migrated and seeded local SQLite databases: `bun run lint`, `bun run check`, `bunx drizzle-kit check`, `bun run build`, `bun test`, and `bun run test:e2e`. Legacy tables and compatibility repository re-exports remain intact pending explicit approval for any future destructive cleanup.
