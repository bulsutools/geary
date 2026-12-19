# Geary - The Better BulSU Student Handbook

Geary is an unofficial, student-managed information portal for Bulacan State University (BulSU) students built with SvelteKit (Svelte 5 runes), Tailwind CSS, and `@sveltejs/adapter-vercel` dynamic SSR. Always verify time-sensitive fees, schedules, and forms directly with the concerned university office. Ask the handbook a question at `/ask` for cited answers drawn from published articles.

## Quickstart

Requires **Bun** (`>= 1.x`) and **Node.js** (`>= 22.23.4`).

```sh
bun install
bun run dev
```

Set `PUBLIC_SITE_URL` in your deployment environment so canonical links, Open Graph URLs, `robots.txt`, and `sitemap.xml` resolve to your production domain (defaults to `https://geary.bulsu.tools` via `.env.example` / CI).

## Contribution form setup

Configure `PUBLIC_TURNSTILE_SITE_KEY` and the server-only `TURNSTILE_SECRET_KEY` for each environment before enabling contributions. Apply the Drizzle migrations before deploying the form and dashboard together. Without valid keys, the form does not accept submissions. For local testing, use Cloudflare’s documented Turnstile test keys; never use test keys in production.

## Ask Geary in local development

To use real Workers AI responses with `bun run dev`, copy `.env.example` to `.env.local` and set `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_AI_API_TOKEN`. Create a Workers AI API token in the Cloudflare dashboard and copy the account ID from the Workers AI REST API setup. Restart the dev server after changing the file. Keep `.env.local` private; it is ignored by Git. Requests use your Cloudflare account and its Workers AI usage limits.

This REST connection is enabled only in development. Deployments continue to use their Workers AI binding.

## Commands

| Command | Action |
| :--- | :--- |
| `bun run dev` | Start the local SvelteKit dev server at `localhost:5173` |
| `bun run check` | Run TypeScript and Svelte diagnostics (`svelte-check`) |
| `bun run build` | Build the SvelteKit SSR bundle for Vercel (`vite build`); also emits `/corpus.json` for the MCP Worker |
| `bun run preview` | Preview the production SvelteKit build locally |
| `bun test` | Run Bun unit tests in `tests/unit/` (`bun run test:unit`) |
| `bun run test:e2e` | Run Playwright E2E, SEO, and Axe accessibility tests in `tests/e2e/` |

## MCP server (read-only)

`mcp/` contains an optional Cloudflare Worker that exposes the handbook to MCP clients (Claude, Cursor, Codex) over Streamable HTTP JSON-RPC. It is read-only, unauthenticated, and serves only the public `/corpus.json` build artifact — no auth, no state, no site runtime.

**Tools:** `search_articles(query, category?)`, `get_article(slug)` (verbatim source Markdown), `list_categories()`, `get_freshness()` (oldest `updatedDate` per category).

**Deploy** (from `mcp/`):

```sh
bunx wrangler deploy
```

`SITE_URL`/`CORPUS_URL` vars in `mcp/wrangler.toml` point the Worker at the corpus; set `CORPUS_URL` to a preview deploy's `/corpus.json` for testing. Point an MCP client at `https://<worker>.<subdomain>.workers.dev/` (or the custom route once provisioned) — POST JSON-RPC `initialize`, then `tools/list`/`tools/call`.

## Local Admin MCP server (stdio)

`scripts/mcp-admin.ts` runs a local stdio JSON-RPC 2.0 MCP server (zero extra dependencies) wrapping `src/lib/server/repositories/admin.ts` with your `.env` / `.env.local` Turso credentials (`TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, optional `MCP_ADMIN_ACTOR`). Every write preserves Zod validation, Markdown compilation, `admin_audit_logs`, and `invalidatePublicCaches()`.

**Tools:** `get_admin_overview`, `list_articles` / `get_article` / `upsert_article` / `delete_article`, `get_calendar` / `update_calendar_meta` / `upsert_calendar_event` / `delete_calendar_event`, and `get_campus_map` plus building, location, college, park, gate, and path mutations.

**Claude Desktop / local MCP client config:**

```json
{
  "mcpServers": {
    "geary-admin": {
      "command": "bun",
      "args": ["scripts/mcp-admin.ts"],
      "cwd": "/absolute/path/to/geary"
    }
  }
}
```

## Adding or editing student articles

1. Review writing guidelines, formatting standards, and source rules in [docs/WRITING_FRAMEWORK.md](./docs/WRITING_FRAMEWORK.md).
2. Add or edit Markdown files inside `src/content/articles/`.
3. Include valid frontmatter matching `src/lib/content-schema.ts`:
   - `title`: Article headline
   - `category`: One of `enrollment`, `academics`, `documents`, `scholarships`, `policies`, `organizations`, or `campus`
   - `subcategory`: Matching subgroup heading inside the category
   - `updatedDate`: ISO date (`YYYY-MM-DD`)
   - `sources`: List of `{ label, url? }` source citations for the end-of-article Sources and References card (legacy single `source` and `sourceUrl` fields remain optional)

## Project documentation

- [CONTRIBUTING.md](./docs/CONTRIBUTING.md) - Contributor workflow, branching, testing gate, and article process
- [AGENTS.md](./AGENTS.md) - Documentation-first workflow rules and dev server notes
- [ARCHITECTURE.md](./docs/ARCHITECTURE.md) - Tech stack, schemas, and directory map
- [API.md](./docs/API.md) - Public `/api/v1/*` endpoints, parameters, and response shapes
- [DESIGN_SYSTEM.md](./docs/DESIGN_SYSTEM.md) - Tokens, typography, and contrast rules
- [TESTING.md](./docs/TESTING.md) - Verification layers and test cases
- [ROADMAP.md](./ROADMAP.md) - Ideas for future work
- [WRITING_FRAMEWORK.md](./docs/WRITING_FRAMEWORK.md) - Editorial, tone, and article writing framework

## Licensing

Copyright 2026 Darl Shanen Floresca.

- **Software:** Geary's source code, executable TypeScript, configuration, and tests are licensed under the [Apache License 2.0](./LICENSE). See also the [NOTICE](./NOTICE).
- **Original content and data:** Geary's original articles, documentation prose, other original content (including original visual assets), and original copyrightable data expressions and selections or arrangements are licensed under [Creative Commons Attribution 4.0 International (CC BY 4.0)](./LICENSE-CONTENT). In mixed files such as `src/data/*.ts` and Svelte pages, the software is Apache-2.0 and original prose or data is CC BY 4.0.

The package metadata uses `(Apache-2.0 AND CC-BY-4.0 AND MIT)` for the mixed distribution. MIT identifies the bundled third-party humanizer skill, not an alternative license for Geary’s own work. These licenses apply to their respective materials, not every file.

These grants cover material Darl Shanen Floresca owns and other material only where the relevant rights holders have authorized the applicable grant. Historical contributor-owned material is being reviewed for relicensing authorization; until confirmed, its existing applicable terms continue to govern. Copies previously obtained under an MIT grant retain the rights granted under that license.

Both licenses permit commercial use, modification, and redistribution without requiring source disclosure or share-alike licensing, subject to their terms. CC BY 4.0 requires attribution in a reasonable manner, a license link, and an indication of changes when applicable. Visible public attribution is preferred where practical, but its placement is governed by the license. A preferred example for Geary content or data is:

> “Title or description,” Darl Shanen Floresca / Geary, https://geary.bulsu.tools, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changes: describe any changes.

Use the actual title, creator credits, source URL, and change information where available; retain any other notices required by the license. For Apache-2.0 software redistribution, follow its license and NOTICE requirements.

Original content assets in `static/` follow the content license only where their rights holders authorize it; verification files and third-party assets retain their own terms. The content license does not grant trademark rights. Third-party materials and dependencies, official university documents, quoted or otherwise incorporated third-party content, and trademarks retain their own rights and terms. Geary does not claim copyright over independent facts or imply that university names or marks are licensed for unrestricted use. The bundled [humanizer skill](./.agents/skills/humanizer/LICENSE) retains its own MIT license and copyright notice.

## Sources and attribution

### Campus map

The campus map contains geographic data from [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Get the live, machine-readable map dataset from the [unfiltered map endpoint](https://geary.bulsu.tools/api/v1/map). Geary's own licensing grants apply to its eligible original software, styling, and independently collected content. See [Campus map licensing](./CAMPUS-MAP-LICENSING.md) for the provenance record, scope of the notices, and API reuse details.

### Student guides

Articles on Geary are sourced from

1. Recent official BulSU PDFs and Board of Regents (BOR) resolutions (such as the Citizen's Charter 2026, updated admission guidelines, and official policy memos).
2. Verified official Facebook announcements from BulSU offices (UAO, Registrar, OSAS, ICTO, e-Library), colleges, BulSU SG, and Local Student Councils.
3. Official `bulsu.edu.ph` websites, portals, and helpdesk documentation, plus official third-party vendor education pages where applicable.
4. Direct confirmation from authorized university personnel or live student account checks for undocumented portal details.

The [2016 Undergraduate Student Manual (BOR Resolution No. 85, Series of 2016)](https://www.bulsu.edu.ph/assets/downloads/files/student_handbook.pdf) is used **only as a fallback** for standing statutory rules (such as grading scales, residency rules, and student rights) that have not been superseded. It is outdated for current procedures, fees, deadlines, and schedules.
