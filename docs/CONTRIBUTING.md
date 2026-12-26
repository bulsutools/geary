# Contributing to Geary

Welcome to **Geary**, an unofficial, student-run information portal for Bulacan State University (BulSU). This document explains how development, article writing, testing, and pull requests work so new contributors can ship changes safely without stepping on each other.

**Terminology note:** Refer to Geary as an **information portal** and to its published entries as **articles** (never "guides") in UI copy, metadata, and docs.

## 1. Local Setup

Geary uses **Bun**, **SvelteKit** (Svelte 5 runes), **Tailwind CSS**, and **`@sveltejs/adapter-vercel`** (dynamic SSR with edge caching).

```bash
bun run dev:docker
```

This starts the SvelteKit dev server (`localhost:5173`) and a local `sqld` libSQL server (`127.0.0.1:8080`). Pull a read-only copy of production data into the local server with:

```bash
bun run db:sync:dev
```

For bare-metal development without Docker, run `bun install && bun run dev`.

Useful scripts from `package.json`:

| Command | Purpose |
| --- | --- |
| `bun run dev:docker` | Start Docker Compose dev environment (app + local `sqld` libSQL server) |
| `bun run db:sync:dev` | Sync production Turso (read-only) into local `sqld` |
| `bun run dev:docker:down` | Stop Docker Compose dev containers |
| `bun run dev` | Start the bare-metal SvelteKit dev server |
| `bun run lint` | Run `oxlint` across `src`, `tests`, and `scripts` |
| `bun run check` | Run `svelte-check` for TypeScript and Svelte validation |
| `bun test` | Run Bun unit tests in `tests/unit` |
| `bun run build` | Build the SvelteKit SSR bundle for Vercel via `vite build` |
| `bun run build:cloudflare` | Build the SvelteKit SSR bundle for Cloudflare (`DEPLOY_TARGET=cloudflare`) |
| `bun run db:push` | Push Drizzle schema changes to the configured Turso/libSQL database |
| `bun run db:seed` | Seed database tables from `src/lib/server/data/` and articles |
| `bun run preview` | Preview the production SvelteKit build locally |
| `bun run test:e2e` | Run Playwright end-to-end and accessibility tests |

### Environment Variables & Optional Services

- **`PUBLIC_SITE_URL`:** Set in your deployment environment so canonical links, Open Graph URLs, `robots.txt`, and `sitemap.xml` resolve to your domain (defaults to `https://geary.bulsu.tools` via `.env.example` / CI).
- **Contribution form (Turnstile):** Configure `PUBLIC_TURNSTILE_SITE_KEY` and server-only `TURNSTILE_SECRET_KEY` per environment before enabling submissions, and apply Drizzle migrations before deploying the form and dashboard together. Without valid keys, the form does not accept submissions. For local testing, use Cloudflare's documented Turnstile test keys; never use test keys in production.
- **Ask Geary (local Workers AI):** To use real Workers AI responses during `bun run dev`, copy `.env.example` to `.env.local` and set `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_AI_API_TOKEN` (from the Cloudflare dashboard Workers AI REST API setup). Restart the dev server after changing `.env.local`. Requests use your Cloudflare account and usage limits; this REST connection is enabled only in development while deployments use their Workers AI binding.

## 2. Documentation-First Workflow

The `docs/` folder is the source of truth for Geary's scope, requirements, architecture, design tokens, and testing rules:

- [ARCHITECTURE.md](./ARCHITECTURE.md) — Stack, SvelteKit SSR architecture, and data contracts
- [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md) — Color tokens, typography, contrast, and component states
- [SECURITY.md](./SECURITY.md) — OWASP ASVS 5.0 L1 baseline, STRIDE threat model, and secret hygiene
- [TESTING.md](./TESTING.md) — Test cases and verification layers
- [ROADMAP.md](../ROADMAP.md) — Ideas for future work
- [WRITING_FRAMEWORK.md](./WRITING_FRAMEWORK.md) — Editorial standard for all articles

**Before writing code:** Read the relevant spec file(s). If your change alters scope, features, requirements, user flows, architecture, design tokens, or testing strategy, **update the matching spec in `docs/` first** in the same PR.

When adding or revising a design or writing principle, name the student objective it serves and find the document that owns the decision. Check whether an existing rule already covers it and extend that rule where possible. Add a section only for a distinct concern. Review the change for repeated rules, contradictions and overlap between the specifications. Link to the canonical rule when another document needs to refer to it.

In the guide editor, place the cursor in the block the resource supports and use **Insert Geary resource**. Check the card in the public guide after saving. Use regular Markdown links when an inline reference is enough.

## 3. Writing and Updating Articles

All articles live in `src/content/articles/` and must follow [WRITING_FRAMEWORK.md](./WRITING_FRAMEWORK.md).

Our standard article workflow:

1. **Gather and cross-check sources:** Collect official BulSU PDFs, verified Facebook advisories (UAO, Registrar, OSAS, ICTO, colleges, SG/LSCs), and official vendor pages. When using AI research tools (such as Gemini Deep Research, ChatGPT, or Meta AI) to survey a broad topic, synthesize findings into one reference and flag every unverified or conflicting claim.
2. **Verify BulSU-specific facts directly:** Never guess campus quotas, exact error messages, office contacts, or portal rules. Confirm them directly (for example, testing a student account or checking with the responsible BulSU office) before publishing.
3. **Draft to the editorial standard:**
   - Lead with the answer—skip warm-up intros and closing summaries.
   - Keep paragraphs short (1–3 sentences), use active voice, and avoid symbol-heavy walls of text.
   - Use **bold** for email addresses (never inline code), descriptive inline links (no raw URLs), and regular bullet lists (never `- [ ]` checkboxes).
   - Put full source attribution in the frontmatter `sources` array with verified `http://` or `https://` URLs (omit `url` for offline PDFs rather than inventing one).
   - Update `updatedDate` (`YYYY-MM-DD`) whenever you edit any part of an article.
4. **Humanize and tighten:** Strip out stiff transitions, filler, and AI-sounding phrasing before opening a PR.

## Licensing and contributions

Geary's licensing boundaries are described in [LICENSING.md](./LICENSING.md): Apache-2.0 for software and CC BY 4.0 for original content and data, subject to the relevant rights holders' authorization. Third-party materials retain their own terms.

When submitting work, identify any material you did not create and its source and license. Submit material for these licenses only when you have the authority to do so, and preserve required notices. Contributors retain their copyrights; this project does not require copyright assignment. Maintainers should resolve uncertain permissions before representing contributor-owned material as covered by a new license.

## 4. Branching, Commits, and Pull Requests

Never commit directly to `main`. Keep each change focused and easy to review or revert:

1. **Create a branch off `origin/main`:**
   - `feat/<short-name>` for new features or articles
   - `fix/<short-name>` for bug fixes
   - `docs/<short-name>` for documentation or spec updates
   - `refactor/<short-name>` for structural cleanup
2. **Use clear conventional commits:**
   - `feat(map): ...`, `fix(search): ...`, `docs(article): ...`, `refactor: ...`, `chore: ...`
3. **Run the local verification gate before pushing:**
   ```bash
   bun run lint
   bun run check
   bun test
   bun run build
   ```
   GitHub Actions (`.github/workflows/ci.yml`) runs `verify` (`oxlint`, `svelte-check`, `drizzle-kit check`, DB push/seed, unit tests, and both Vercel + Cloudflare builds), Playwright `e2e`, and the `security` job (`gitleaks`, auth/RBAC/CSRF unit and E2E tests) on every pull request targeting `main`.
4. **Open a pull request:** Summarize what changed, why, and the verification output. If you are stacking a PR on another branch that gets squash-merged into `main`, rebase your branch onto `origin/main` (`git rebase --onto origin/main <old-base> <your-branch>`) and force-push with `--force-with-lease` to clear conflicts cleanly.

## 5. Working with AI Coding Agents

Contributors are welcome to use AI coding agents (such as Antigravity) alongside manual development:

- **Follow `AGENTS.md`:** The repository root `AGENTS.md` enforces the documentation-first rule and article writing framework.
- **Iterate in small slices:** Review changes in the browser and diff before committing. If a UI experiment does not feel right, revert it cleanly instead of layering workarounds.
- **Verify every claim and diff:** Treat AI-generated research, URLs, and code as drafts until `bun run check`, `bun test`, `bun run build`, and your own review confirm them.

## 6. Maintainer Note: Syncing Dual Remotes

Maintainers who work across both `shnflrsc/geary` (`origin`) and `bulsutools/geary` (`bulsutools`) merge upstream `origin/main` into `bulsutools/main` using a dedicated sync branch (for example, `sync/upstream-main-<n>`) and PR. Keep org-specific deployment or domain settings (such as `https://geary.bulsu.tools` in `src/routes/robots.txt/+server.ts` or org CI workflows) intact when resolving merge conflicts.
