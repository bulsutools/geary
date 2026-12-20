# Contributing to Geary

Welcome to **Geary**, an unofficial, student-run information portal for Bulacan State University (BulSU). This document explains how development, article writing, testing, and pull requests work so new contributors can ship changes safely without stepping on each other.

**Terminology note:** Refer to Geary as an **information portal** and to its published entries as **articles** (never "guides") in UI copy, metadata, and docs.

## 1. Local Setup

Geary uses **Bun**, **SvelteKit** (Svelte 5 runes), **Tailwind CSS**, and **`@sveltejs/adapter-vercel`** (dynamic SSR with edge caching).

```bash
bun install
bun run dev
```

Useful scripts from `package.json`:

| Command | Purpose |
| --- | --- |
| `bun run dev` | Start the local SvelteKit dev server |
| `bun run lint` | Run `oxlint` across `src`, `tests`, and `scripts` |
| `bun run check` | Run `svelte-check` for TypeScript and Svelte validation |
| `bun test` | Run Bun unit tests in `tests/unit` |
| `bun run build` | Build the SvelteKit SSR bundle for Vercel via `vite build` |
| `bun run build:cloudflare` | Build the SvelteKit SSR bundle for Cloudflare (`DEPLOY_TARGET=cloudflare`) |
| `bun run db:push` | Push Drizzle schema changes to the configured Turso/libSQL database |
| `bun run db:seed` | Seed database tables from `src/lib/server/data/` and articles |
| `bun run preview` | Preview the production SvelteKit build locally |
| `bun run test:e2e` | Run Playwright end-to-end and accessibility tests |

## 2. Documentation-First Workflow

The `docs/` folder is the source of truth for Geary's scope, requirements, architecture, design tokens, and testing rules:

- [ARCHITECTURE.md](./ARCHITECTURE.md) — Stack, SvelteKit SSR architecture, and data contracts
- [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md) — Color tokens, typography, contrast, and component states
- [SECURITY.md](./SECURITY.md) — OWASP ASVS 5.0 L1 baseline, STRIDE threat model, and secret hygiene
- [TESTING.md](./TESTING.md) — Test cases and verification layers
- [ROADMAP.md](../ROADMAP.md) — Ideas for future work
- [WRITING_FRAMEWORK.md](./WRITING_FRAMEWORK.md) — Editorial standard for all articles

**Before writing code:** Read the relevant spec file(s). If your change alters scope, features, requirements, user flows, architecture, design tokens, or testing strategy, **update the matching spec in `docs/` first** in the same PR.

When a change connects Geary domains, use the [Cross-Feature Integration principle](./DESIGN_SYSTEM.md#13-cross-feature-integration) to decide whether the connection helps the student and where to surface it.

Review links across Geary domains as part of each change:

1. Does this resource reference an existing resource in another Geary domain?
2. Would linking that resource meaningfully help the student?
3. Is the destination accurate, current, and applicable?
4. Would a reciprocal relationship provide additional value?
5. Does the integration avoid unnecessary duplication and cognitive effort?

Use canonical relative links in prose for isolated references, such as `[request a replacement ID](/documents/student-id-replacement)`. Use `/directories/bulsu-offices?record=main-campus-office-of-the-university-registrar` for an individual office. The Integration inventory detects supported links, shows legacy destinations and checks whether the target exists.

For a reusable association, open **Cross-Feature Relationships** in the saved resource's editor. Select the purpose, search for the destination, and choose the appropriate campus, audience or guide section where applicable. Edit the relationship on its owner. For example, update an issuing office on the Document, and update directions on the office record. Review the resulting links from both sides when the relationship is reciprocal.

Before removing a resource, open its incoming references and follow the links to the originating editors. Remove or reassign structured relationships and update contextual links in the source content. The server rechecks before permanent deletion. Leave uncertain associations flagged for editorial review until an appropriate source confirms them.

When linking a calendar event to a procedure, verify the academic cycle, audience, term, campus and procedural stage. Enable upcoming dates only for an actionable window at the relevant guide section. Reschedule the existing event when its dates move. Archive or cancel events through the Calendar editor when applicable. Establish a new relationship for a new cycle only after reviewing the new event.

Use **Integration** in the admin navigation to check broken, unavailable, legacy and review items. A technically valid destination still needs factual verification. Run the [cross-feature checks](TESTING.md#cross-feature-integration) before review. See the [architecture](ARCHITECTURE.md#34-cross-feature-references) for ownership and lifecycle behavior and the [implementation record](CROSS_FEATURE_INTEGRATION_IMPLEMENTATION.md) for pending editorial work. Routine seeding preserves existing live records and relationships.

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

Geary's intended licensing boundaries are described in the [root README](../README.md#licensing): Apache-2.0 for software and CC BY 4.0 for original content and data, subject to the relevant rights holders' authorization. Third-party materials retain their own terms.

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
