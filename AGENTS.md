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

Dev server:

```
bun run dev
```

Verification before committing:
- Article-only edits: `bun test tests/unit/content.test.ts`
- Code/config edits: `bun run lint; bun run check; bun test; bun run build` (plus `bunx drizzle-kit check` for `src/lib/server/db/schema.ts` changes)

## Canonical structured information

Directories owns structured information collections. Campus Map, Documents, and Academic Calendar present the same typed records. Reuse the directory data layer and shared writes. Keep Student Guides editorial and resolve their references through canonical record IDs. Never store a second authoritative copy for a presentation. See `docs/DIRECTORY_ARCHITECTURE_AUDIT.md` and `docs/DIRECTORY_IMPLEMENTATION_PROGRESS.md` for the migration design and phase gates.
