# Geary

An unofficial, student-managed information portal for Bulacan State University (BulSU) — bringing student guides, campus maps, academic calendars, document checklists, and directories into one place.

**Live site:** [geary.bulsu.tools](https://geary.bulsu.tools) · Ask the handbook a question at [`/ask`](https://geary.bulsu.tools/ask) for cited answers drawn from published articles.

> Always verify time-sensitive fees, schedules, and forms directly with the concerned university office.

## Quickstart

Requires **Bun** (`>= 1.x`), **Node.js** (`>= 22.23.4`), and Docker (for the default dev stack).

```sh
# 1. Start the app (localhost:5173) + local sqld libSQL server (127.0.0.1:8080)
bun run dev:docker

# 2. Sync production data (read-only) into your local sqld server
bun run db:sync:dev
```

Stop containers with `bun run dev:docker:down`. Prefer running without Docker? `bun install && bun run dev` starts SvelteKit against a local SQLite database.

For environment variables (`PUBLIC_SITE_URL`, Turnstile, and local Workers AI keys for Ask Geary), see [docs/CONTRIBUTING.md](./docs/CONTRIBUTING.md#environment-variables--optional-services).

## Common commands

| Command | Action |
| :--- | :--- |
| `bun run dev:docker` | Start app + local `sqld` libSQL server in Docker |
| `bun run db:sync:dev` | Pull production Turso (read-only) into local `sqld` |
| `bun run dev` | Start bare-metal SvelteKit dev server at `localhost:5173` |
| `bun run lint` | Run `oxlint` across `src`, `tests`, and `scripts` |
| `bun run check` | Run TypeScript and Svelte diagnostics (`svelte-check`) |
| `bun test` | Run unit tests in `tests/unit/` |
| `bun run test:e2e` | Run Playwright E2E, SEO, and accessibility tests |
| `bun run build` | Build production SSR bundle (also emits `/corpus.json`) |

Built with **SvelteKit** (Svelte 5 runes), **Tailwind CSS**, **Turso/libSQL + Drizzle**, targeting **Cloudflare Pages/Workers** and **Vercel**.

## Contributing

Contributions are welcome!

- **Code & setup:** See [docs/CONTRIBUTING.md](./docs/CONTRIBUTING.md) for branching, commits, environment setup, and the verification gate.
- **Articles:** See [docs/WRITING_FRAMEWORK.md](./docs/WRITING_FRAMEWORK.md) for editorial rules, source hierarchy, and frontmatter guidelines (`src/content/articles/`).

## Documentation

| Doc | What's inside |
| :--- | :--- |
| [CONTRIBUTING.md](./docs/CONTRIBUTING.md) | Setup, env vars, branching, PRs, and testing gate |
| [WRITING_FRAMEWORK.md](./docs/WRITING_FRAMEWORK.md) | Editorial standard, tone, and source verification |
| [ARCHITECTURE.md](./docs/ARCHITECTURE.md) | Tech stack, schemas, and directory map |
| [API.md](./docs/API.md) | Public `/api/v1/*` endpoints and response shapes |
| [DESIGN_SYSTEM.md](./docs/DESIGN_SYSTEM.md) | Color tokens, typography, and contrast rules |
| [SECURITY.md](./docs/SECURITY.md) | OWASP ASVS 5.0 L1 baseline and secret hygiene |
| [TESTING.md](./docs/TESTING.md) | Verification layers and `TC-*` test cases |
| [OPERATIONS.md](./docs/OPERATIONS.md) | Migrations, backups, and operational checks |
| [MCP.md](./docs/MCP.md) | Read-only public MCP Worker & local admin MCP server |
| [LICENSING.md](./docs/LICENSING.md) | Full licensing terms, attribution, and exceptions |
| [ROADMAP.md](./ROADMAP.md) | Shipped milestones and ideas for future work |
| [AGENTS.md](./AGENTS.md) | Workflow rules for AI coding agents |

## License & attribution

Copyright 2026 Darl Shanen Floresca.

- **Software** is licensed under [Apache-2.0](./LICENSE) (see [NOTICE](./NOTICE)).
- **Original content and data** are licensed under [CC BY 4.0](./LICENSE-CONTENT).
- **Campus map data** includes [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) — see [CAMPUS-MAP-LICENSING.md](./CAMPUS-MAP-LICENSING.md).

Full licensing scope, third-party exceptions, and preferred attribution format live in [docs/LICENSING.md](./docs/LICENSING.md).
