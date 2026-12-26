## Project Specifications & Token-Efficient Context Rules

`docs/` holds the project specs:

- `ENGINEERING.md` — authoritative engineering standards, 24 domains, quality gates (Definition of Done)
- `docs/ARCHITECTURE.md` — Bun + SvelteKit 3 + Svelte 5 + Tailwind v4 + Turso/Drizzle stack, routes, contracts
- `docs/API.md` — public `/api/v1/*` endpoints, parameters, and response shapes
- `docs/DESIGN_SYSTEM.md` — color tokens, WCAG contrast, typography, component states
- `docs/SECURITY.md` — OWASP ASVS 5.0 L1 baseline, STRIDE threat model, and secret hygiene
- `docs/TESTING.md` — verification layers, `TC-*` cases, CLI pipeline
- `ROADMAP.md` — shipped milestones and remaining ideas for future work
- `docs/WRITING_FRAMEWORK.md` — editorial, formatting, and source standard for articles

### Mandatory Workflow
1. **Docs on demand only:** Do NOT pre-read `ENGINEERING.md` or `docs/*.md` whole before coding. Only grep and read the specific domain/section needed when requirements, tokens, standards, or contracts are ambiguous.
2. **Scope doc updates:** Update `docs/*.md` ONLY when adding/removing routes, changing API/data schemas, or altering MVP scope. Skip doc updates for UI tweaks, bug fixes, copy changes, and article edits.
3. **Context diet:** Never read large files whole (`docs/*.md`, `src/lib/server/data/campus-map.ts`, `src/lib/server/data/academic-calendar.ts`, `src/lib/server/repositories/admin.ts`). Search for the symbol/section first and read targeted line ranges.
4. **Articles (`src/content/articles/`):** Follow `docs/WRITING_FRAMEWORK.md` and run the `humanizer` skill. For live Turso content edits via MCP, use `scripts/mcp-admin.ts` (`bun scripts/mcp-admin.ts`).

## Development

Dev server (preferred: Docker Compose with local libSQL `sqld` server):

```
bun run dev:docker      # starts app (localhost:5173) + libSQL sqld (127.0.0.1:8080)
bun run db:sync:dev     # read-only sync from prod Turso -> local sqld
bun run dev:docker:down # stop containers
```

Do NOT point local development directly at production Turso for writes/testing; sync prod into `sqld` with `bun run db:sync:dev` instead. (`bun run dev` remains available for bare-metal work against a local SQLite file.)

Verification before committing:
- Article-only edits: `bun test tests/unit/content.test.ts`
- Code/config edits: `bun run lint; bun run check; bun test; bun run build` (plus `bunx drizzle-kit check` for `src/lib/server/db/schema.ts` changes)

## Canonical structured information

Directories owns tabular reference collections (`directory_collections` / `directory_records`). Student Guides, Documents, Campus Map, and Academic Calendar stand on their own as dedicated domains while sharing the canonical `directory_entities` identity and `directory_relationships` link layer. Keep Student Guides editorial and resolve cross-feature references through canonical entity IDs. Never store a second authoritative copy for a presentation.
