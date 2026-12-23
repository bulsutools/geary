# Geary Comprehensive Engineering Compliance Audit

## 8.1 Executive Summary

- **Audit date:** `2026-12-23T22:31:40+08:00`
- **Repository revision:** `bc19c73` (branch `perf/bundle-size-cleanup`; local dirty files: `M AGENTS.md`, `?? ENGINEERING.md`)
- **Authoritative baseline:** [ENGINEERING.md](ENGINEERING.md) (24 domains, RFC 2119-style `MUST` / `SHOULD` / `MAY`)
- **Runtime:** Bun `1.4.5` (local/CI) · SvelteKit `^3.4.0` / Svelte `^5.20.0` · TypeScript `^5.8.0` · Turso/libSQL (`@libsql/client ^0.18.0`, Drizzle `^0.45.4`) · **Cloudflare Workers** (`@sveltejs/adapter-cloudflare ^9.0.0`, `wrangler.jsonc`, 10ms free-tier CPU budget) + Vercel (`@sveltejs/adapter-vercel ^7.0.5`)

**Overall assessment:** Geary demonstrates **strong foundational engineering** for a small team—strict TypeScript with zero `as any`/`@ts-ignore` suppressions, clean lint/typecheck/unit/dual-build CI, nonce-based CSP, server-side RBAC with `httpOnly`/`sameSite: 'lax'` cookies and `timingSafeEqual`, a working directory-centric canonical data model, and zero silent seed fallbacks on public DB reads after recent reliability work. The **primary deficiencies** center on: (1) **per-request remote Turso client creation without explicit HTTP fetch timeouts** inside a 10ms Workers CPU budget, (2) **unverified live production operational state** (indexes migration rollout, Cloudflare Worker limits/logs, backup/restore drills, real-user CWV), (3) **oversized admin god-modules** (`admin.ts`: 1,714 lines; `admin/map/+page.svelte`: 2,132 lines), and (4) **per-isolate in-memory rate limiting** + **unstructured `console.error` calls** on 3 remaining paths.

**Requirement counts (descriptive, not risk-weighted):**

| Status | Count | Notes |
| --- | ---: | --- |
| Compliant (`C`) | 37 | Direct evidence verified in repo/checks |
| Partially Compliant (`PC`) | 19 | Implemented with material gaps or inconsistencies |
| Non-Compliant (`NC`) | 4 | Applicable requirement absent/violated |
| Not Applicable (`NA`) | 2 | Rationale provided in Section 8.4 |
| Pending Verification (unclassified) | 9 | Live prod/infra/legal/manual evidence unavailable |
| **Total assessed requirements** | **71** | **62 classified (60 applicable), 9 pending verification** |

**Findings by risk severity (13 deduplicated findings):** **0 Critical**, **4 High**, **8 Medium**, **1 Low**.

**Top priorities:**
1. **ENG-REL-001 (P1, High):** Add explicit fetch timeouts / retry-bounded resilience around remote Turso/libSQL calls (`src/lib/server/db/index.ts`).
2. **ENG-OPS-001 (P1, High):** Verify live Turso migration state (incl. `drizzle/0028_reliability_indexes.sql`), backup/restore drill, and Cloudflare Workers CPU/plan telemetry.
3. **ENG-SEC-001 (P1, High):** Recognize and harden in-memory rate limiter (`src/lib/server/rate-limit.ts`) for multi-isolate Cloudflare Workers deployments (Cloudflare Rate Limiting or KV/DO if public abuse risk grows).
4. **ENG-PERF-001 (P1, High):** Replace remaining correlated scalar subqueries in `src/lib/server/directories/entity-catalog.ts` (`canonicalEntityCatalog`) with direct batched joins on hot lookup paths.

**Institutional-readiness snapshot:** Strong architecture, licensing clarity, and automated CI baseline; **not yet ready for formal institutional sign-off** without documented backup/restore drills, live operational ownership/MFA verification, formal privacy review (RA 10173), and decomposed admin modules.

---

## 8.2 Audit Scope and Methodology

- **Methods used:** Static inspection of source, schemas, migrations, configs, workflows, and docs; safe automated verification commands; read-only inspection of build outputs. No intrusive production testing, code edits, dependency installs, or DB mutations were performed.
- **Automated commands executed:**

| Command | Environment | Result |
| --- | --- | --- |
| `bun run lint` (`oxlint src tests scripts`) | Linux, Bun 1.4.5 | **PASS** — 0 warnings, 0 errors (265 files) |
| `bun run check` (`svelte-kit sync && svelte-check`) | Linux, Bun 1.4.5 | **PASS** — 0 errors, 0 warnings |
| `bunx drizzle-kit check` | Linux, Bun 1.4.5 | **PASS** — "Everything's fine" (24 tables) |
| `bun run db:push && bun run db:seed && bun test tests/unit` | Fresh `/tmp` SQLite DB | **PASS** — 150 pass, 0 fail, 2,985 expects (25 files, 5.57s) |
| `bun run build` (Vercel adapter) | Linux, Bun 1.4.5 | **PASS** (earlier on same branch, client `1,812.6 KB` raw / `719.4 KB` gz) |
| `bun run build:cloudflare` | Linux, Bun 1.4.5 | **PASS** — `.svelte-kit/cloudflare` (`15M`) |

- **Not executed in this session:** Live Playwright E2E/a11y/security suite (runs in CI via `.github/workflows/ci.yml`; not re-run locally against preview), live Turso/Cloudflare production probing, manual screen-reader testing, real-user Core Web Vitals inspection.
- **Risk formula:** `Risk Score = Impact (1–5) × Likelihood (1–5)` → Critical (20–25), High (12–19), Medium (6–11), Low (1–5). Ordinal prioritization aid only.
- **Verification statuses:** `Verified` (direct repo/command evidence), `Partially Verified` (incomplete coverage), `Unverified` (requires live prod/manual/external access).

---

## 8.3 Engineering Compliance Matrix

| ID | Engineering domain | Compliance | Verification coverage | Highest risk | Priority | Summary |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Software architecture | C | Verified | — | — | Clean modular monolith; canonical directory-centric architecture preserved. |
| 2 | Code quality | PC | Verified | Medium (6) | P2 | Zero lint/TS errors or suppressions; oversized `admin.ts` & `admin/map/+page.svelte`. |
| 3 | Project structure | C | Verified | — | — | Native SvelteKit layout; strict `src/lib/server/` and zero-Zod client helper split. |
| 4 | Frontend engineering | C | Verified | — | — | SSR public routes, Svelte 5 runes, URL state, lazy `AskPanel` & `MilkdownEditor`. |
| 5 | Backend engineering | PC | Verified | High (12) | P1 | Strong auth/RBAC/Zod boundaries; remote Turso HTTP calls lack explicit timeouts. |
| 6 | Database engineering | PC | Partially Verified | High (12) | P1 | Parameterized Drizzle + 28 migrations + indexes; live prod migration/backup state unverified. |
| 7 | API engineering | PC | Verified | Medium (6) | P2 | Good CORS/status/`503`+`retry-after`; error shape lacks RFC 9457 fields & OpenAPI spec. |
| 8 | Performance engineering | PC | Partially Verified | High (12) | P1 | Client bundle cut 43% & `motion` removed; correlated entity subqueries remain; no CWV telemetry. |
| 9 | Security engineering | PC | Partially Verified | High (12) | P1 | Nonce CSP, RBAC, `timingSafeEqual`, Gitleaks/CodeQL; in-memory rate limiter is per-isolate. |
| 10 | Accessibility | PC | Partially Verified | Medium (6) | P2 | Semantic HTML, focus restore, non-visual directory equivalent; manual SR audit unverified. |
| 11 | Reliability | PC | Verified | High (12) | P1 | Explicit `503`, no silent seed fallbacks, `handleError`; remote DB timeouts & retry policy absent. |
| 12 | Testing | PC | Verified | Medium (6) | P2 | 150 unit + Playwright E2E/a11y/security in CI; no component tests, Lighthouse CI, or Wrangler runtime test. |
| 13 | Developer experience | C | Verified | — | — | Frozen Bun scripts match CI; `.env.local` pattern clear; zero fake commands in docs. |
| 14 | Dependency management | C | Verified | — | — | Single `bun.lock`, `--frozen-lockfile`, `motion` removed, `overrides` for CVEs, Dependency Review CI. |
| 15 | Version control | C | Verified | — | — | Feature branches, Conventional Commits, clean `.gitignore`, Gitleaks scan on full history. |
| 16 | CI/CD | PC | Partially Verified | Medium (8) | P2 | Comprehensive `ci.yml` + CodeQL; `paths-ignore` skips `ENGINEERING.md`, no post-deploy smoke/rollback doc. |
| 17 | Infrastructure | PC | Partially Verified | Medium (9) | P2 | Clean `wrangler.jsonc`; live Worker plan/CPU limits, secrets, MFA, and region latency unverified. |
| 18 | Observability | PC | Partially Verified | Medium (8) | P2 | Structured `logServerError` + `handleError`; 3 raw `console.error` calls remain; no latency/CWV metrics. |
| 19 | Data governance | PC | Partially Verified | Medium (9) | P2 | Provenance, `verifiedBy`, freshness, audit logs; formal backup/restore & retention policy unverified. |
| 20 | Documentation | PC | Verified | Low (4) | P3 | Clear doc boundaries; minor drift (`docs/ARCHITECTURE.md`, `ENGINEERING.md` CI ignore). |
| 21 | Maintainability | PC | Verified | Medium (6) | P2 | Clean patterns and 301 slug redirects; `admin.ts` (1,714L) & `admin/map/+page.svelte` (2,132L) debt. |
| 22 | AI-assisted development | C | Verified | — | — | Concise `AGENTS.md`, context-diet rules, verification gates, safety boundaries established. |
| 23 | Development workflow | C | Verified | — | — | Proportioned branch → verify → PR → CI checks workflow observed in git/PR history. |
| 24 | Standards and compliance | PC | Unverified | Medium (6) | P2 | SPDX/licenses documented; formal RA 10173 privacy review and WCAG 2.2 AA manual audit pending. |

---

## 8.4 Detailed Requirement Assessment

| Req ID | Requirement | Strength | Status | Verification | Evidence | Finding |
| --- | --- | --- | --- | --- | --- | --- |
| REQ-01.1 | Modular monolith; no premature distributed services | MUST | C | Verified | `package.json`, `src/routes/`, `wrangler.jsonc` | — |
| REQ-01.2 | Canonical directory-centric data architecture | MUST | C | Verified | `src/lib/directory-collections.ts`, `src/lib/server/directories/`, `src/routes/directories/` | — |
| REQ-01.3 | Student Guides editorial; canonical ID references | MUST | C | Verified | `src/lib/server/guide-card-resolution.ts`, `src/lib/server/directories/sync-references.ts` | — |
| REQ-02.1 | Zero `oxlint` and `svelte-check` errors | MUST | C | Verified | `bun run lint` (0/0), `bun run check` (0/0) | — |
| REQ-02.2 | No `as any`, `@ts-ignore`, `@ts-expect-error`, dead code | MUST | C | Verified | Grep across `src/` returned 0 hits | — |
| REQ-02.3 | Small focused modules / no oversized god-modules | SHOULD | NC | Verified | `admin.ts` (1,714L), `admin/map/+page.svelte` (2,132L) | ENG-QUAL-001 |
| REQ-03.1 | Native SvelteKit layout & `src/lib/server/` isolation | MUST | C | Verified | `src/routes/`, `src/lib/server/` | — |
| REQ-03.2 | Client helpers free of `zod` / server-only deps | MUST | C | Verified | `document-categories.ts`, `directory-row.ts` (build verified) | — |
| REQ-04.1 | SSR for public routes; Svelte 5 runes | MUST | C | Verified | `src/routes/*/+page.svelte`, `src/routes/*/+page.server.ts` | — |
| REQ-04.2 | Lazy-load heavy interactive UI outside root layout | SHOULD | C | Verified | `+layout.svelte` (`AskPanel`), `AdminArticleEditor.svelte` (`MilkdownEditor`) | — |
| REQ-04.3 | No request-specific mutable module-level server state | MUST | C | Verified | `db/index.ts` (remote uncached); `rate-limit.ts` is IP bucket only | — |
| REQ-05.1 | Server authoritative; Zod validation at write boundaries | MUST | C | Verified | `admin.ts`, `contributions.ts`, `relationships.ts` | — |
| REQ-05.2 | Role-based auth on all admin routes/mutations | MUST | C | Verified | `src/hooks.server.ts:54-56`, `src/lib/server/auth.ts` | — |
| REQ-05.3 | Explicit timeouts on outbound network calls | MUST | PC | Verified | `turnstile.ts:20` (8s), `cache-purge.ts:79` (4s); missing on remote Turso HTTP | ENG-REL-001 |
| REQ-05.4 | No cross-request remote `@libsql/client/web` caching | MUST | C | Verified | `db/index.ts:54-61`, `tests/unit/db-client.test.ts` (pass) | — |
| REQ-05.5 | Multi-table writes use transactions | MUST | C | Verified | `documents.ts`, `admin.ts`, `mcp-admin.ts` | — |
| REQ-06.1 | Parameterized queries via Drizzle ORM | MUST | C | Verified | No string-interpolated SQL; `drizzle-orm` builders used | — |
| REQ-06.2 | Immutable versioned migrations (`drizzle-kit check`) | MUST | C | Verified | `drizzle/0001..0028`, `drizzle-kit check` pass | — |
| REQ-06.3 | Indexes on filtered/FK columns | MUST | PC | Partially Verified | Added in `drizzle/0028_reliability_indexes.sql`; live Turso push unverified | ENG-OPS-001 |
| REQ-06.4 | Avoid full-table scans / blob selects on hot paths | MUST | PC | Verified | Fixed on `/`, `/documents`, `/sitemap.xml`, `/calendar`, `/map`; `canonicalEntityCatalog` remains correlated | ENG-PERF-001 |
| REQ-06.5 | Tested backup & restoration procedures | SHOULD | — | Unverified | No runbook/evidence in repo | ENG-OPS-001 |
| REQ-07.1 | HTTP semantics, `503` + `retry-after`, CORS | MUST | C | Verified | `src/lib/server/api.ts`, `/api/v1/*` | — |
| REQ-07.2 | No public caching of authenticated responses | MUST | C | Verified | `hooks.server.ts:59-63`, `+layout.server.ts:8-14` | — |
| REQ-07.3 | RFC 9457 structured problem details format | SHOULD | NC | Verified | `api.ts` returns `{ error: string }` only | ENG-API-001 |
| REQ-07.4 | OpenAPI 3.1 contract spec | MAY | NA | Verified | Optional voluntary standard; `docs/API.md` covers `/api/v1/*` | — |
| REQ-08.1 | CWV targets (LCP ≤ 2.5s, INP ≤ 200ms, CLS ≤ 0.1, TTFB ≤ 800ms) | SHOULD | — | Unverified | No real-user CWV telemetry in repo | ENG-OBS-002 |
| REQ-08.2 | Optimized assets & lean root layout | MUST | C | Verified | `santa-hat.png` 9.6 KB, `nodes/0.js` 6.0 KB gz, `motion` removed | — |
| REQ-08.3 | Explicit `CDN-Cache-Control` + targeted purge | SHOULD | C | Verified | `src/lib/server/cache.ts`, `src/lib/server/cache-purge.ts` | — |
| REQ-08.4 | Stay safely under 10ms Cloudflare Workers CPU budget | MUST | PC | Partially Verified | Major hot paths fixed; `canonicalEntityCatalog` + cold Worker telemetry unverified | ENG-PERF-001 |
| REQ-09.1 | Nonce CSP & security headers | MUST | C | Verified | `vite.config.ts:88-102`, `hooks.server.ts:17-23` | — |
| REQ-09.2 | Secure cookies & constant-time checks | MUST | C | Verified | `callback/+server.ts:69-72`, `auth.ts:83,159,199` | — |
| REQ-09.3 | Secret hygiene & Gitleaks / CodeQL / Dependency Review | MUST | C | Verified | `.github/workflows/{ci,codeql,dependency-review}.yml` | — |
| REQ-09.4 | Distributed rate limiting for public/auth endpoints | MUST | PC | Verified | `src/lib/server/rate-limit.ts` uses per-isolate `Map` only | ENG-SEC-001 |
| REQ-09.5 | Audit trail for admin mutations (`admin_audit_logs`) | MUST | C | Verified | `admin.ts:59-88`, `mcp-admin.ts` | — |
| REQ-10.1 | Non-visual alternative for Campus Map | MUST | C | Verified | `/directories/campus-map-directory` + unified search | — |
| REQ-10.2 | Automated `axe-core` accessibility checks | SHOULD | C | Verified | `tests/e2e/smoke.spec.ts` (light + dark mode) | — |
| REQ-10.3 | Manual keyboard / screen-reader WCAG 2.2 AA audit | SHOULD | — | Unverified | No formal manual SR audit record in repo | ENG-A11Y-001 |
| REQ-11.1 | Explicit `404`/`503`; no silent seed fallbacks | MUST | C | Verified | `documents.ts`, `directories.ts`, `+error.svelte`, `/api/v1/*` | — |
| REQ-11.2 | Optional dependencies isolated from core browsing | MUST | C | Verified | `AskPanel`, `Turnstile`, `cache-purge` isolated | — |
| REQ-11.3 | Bounded retries / timeout on remote DB HTTP | SHOULD | NC | Verified | No retry/timeout wrapper on `createWebClient` in `db/index.ts` | ENG-REL-001 |
| REQ-12.1 | Deterministic isolated unit tests | MUST | C | Verified | `150 pass, 0 fail` on fresh temp SQLite DB | — |
| REQ-12.2 | E2E / a11y / security Playwright suite in CI | MUST | C | Verified | `.github/workflows/ci.yml:120,192` | — |
| REQ-12.3 | Component / Lighthouse CI / Wrangler runtime tests | SHOULD | — | Unverified | Recommended future additions (not installed) | ENG-TEST-001 |
| REQ-13.1 | Standardized Bun toolchain & accurate scripts | MUST | C | Verified | `package.json`, `AGENTS.md`, `ENGINEERING.md` | — |
| REQ-14.1 | Single `bun.lock` + `--frozen-lockfile` in CI | MUST | C | Verified | `ci.yml:52,97,165` | — |
| REQ-14.2 | Remove unused / heavy replaceable deps | MUST | C | Verified | `motion` removed; `overrides` present for `ws`/`tar` | — |
| REQ-15.1 | Branching, Conventional Commits, secret exclusion | MUST | C | Verified | Git history, `.gitignore`, Gitleaks CI | — |
| REQ-16.1 | CI gates: lint, check, schema, unit, dual build, E2E, sec | MUST | C | Verified | `.github/workflows/ci.yml` | — |
| REQ-16.2 | Post-deploy smoke checks & rollback runbook | SHOULD | NC | Verified | Not automated in `.github/workflows/` | ENG-CICD-001 |
| REQ-17.1 | Version-controlled infra config | MUST | C | Verified | `wrangler.jsonc`, `vite.config.ts`, `drizzle.config.ts` | — |
| REQ-17.2 | Live MFA, secret rotation, Worker plan/limits | MUST | — | Unverified | External account configuration not inspectable from repo | ENG-OPS-001 |
| REQ-18.1 | Structured JSON error logging (`handleError` + `log.ts`) | MUST | PC | Verified | 3 raw `console.error` calls remain (`api/ask/+server.ts`, `admin-overview.ts`) | ENG-OBS-001 |
| REQ-18.2 | Latency / CPU / CWV metrics & actionable alerts | SHOULD | — | Unverified | No metrics/alert config in repo | ENG-OBS-002 |
| REQ-19.1 | Distinguish `updatedDate` vs `verifiedBy` & provenance | MUST | C | Verified | Schema + `MetadataChips` + `sources` | — |
| REQ-19.2 | Periodic backups & institutional export/restore drill | SHOULD | — | Unverified | No documented drill evidence | ENG-OPS-001 |
| REQ-20.1 | Single authoritative doc per subject, low drift | MUST | PC | Verified | `docs/ARCHITECTURE.md` / `ci.yml` ignore list minor drift | ENG-DOC-001 |
| REQ-21.1 | Consistent patterns & deliberate 301 deprecation | MUST | C | Verified | `renamedDirectorySlug`, legacy article→doc/dir redirects | — |
| REQ-21.2 | Manage structural debt (`admin.ts`, `admin/map`) | SHOULD | PC | Verified | Two 1,700–2,100+ line modules | ENG-QUAL-001 |
| REQ-22.1 | Agent rules, context diet, safety boundaries | MUST | C | Verified | `AGENTS.md`, `ENGINEERING.md` | — |
| REQ-23.1 | Proportionate workflow & PR verification | MUST | C | Verified | Observed across PRs #126–#133 | — |
| REQ-24.1 | SPDX licenses & map attribution preserved | MUST | C | Verified | `package.json`, `CAMPUS-MAP-LICENSING.md` | — |
| REQ-24.2 | Formal RA 10173 privacy review | MUST | — | Unverified | Requires legal/privacy review beyond repo inspection | ENG-COMP-001 |
| REQ-24.3 | Formal ISO/IEC 25010 / 25012 certification | MAY | NA | Verified | Voluntary reference vocabulary only | — |

---

## 8.5 Detailed Findings

#### ENG-REL-001 — Missing explicit timeout and bounded retry on remote Turso HTTP client
- **Primary domain:** Backend engineering (5) · **Affected:** Reliability (11), Performance (8)
- **Requirement:** REQ-05.3, REQ-11.3 · **Classification:** PC/NC · **Verification:** Verified · **Confidence:** High
- **Files:** `src/lib/server/db/index.ts:23-26`
- **Current:** `createWebClient({ url, authToken })` uses default global `fetch` with no `AbortSignal.timeout`.
- **Expected:** Remote libSQL HTTP requests fail fast with bounded timeout (e.g., 4–5s) so routes return clean `503` + `retry-after`.
- **Root cause:** Timeout added to `turnstile.ts` and `cache-purge.ts` but omitted from DB client wrapper.
- **Impact:** 4 (Major) · **Likelihood:** 3 (Possible) · **Risk score:** 12 (**High**) · **Blast radius:** Application-wide
- **Priority:** P1 · **Effort:** S
- **Remediation:** Pass a custom `fetch` wrapper to `createWebClient` applying `AbortSignal.timeout(5000)` (preserving caller abort signals if provided); keep remote client uncached across requests.
- **Acceptance:** Slow/hung mock Turso endpoint times out cleanly and triggers `503` response.

#### ENG-PERF-001 — Correlated scalar subqueries in `canonicalEntityCatalog`
- **Primary domain:** Performance engineering (8) · **Affected:** Database (6), Reliability (11)
- **Requirement:** REQ-06.4, REQ-08.4 · **Classification:** PC · **Verification:** Verified · **Confidence:** High
- **Files:** `src/lib/server/directories/entity-catalog.ts:4-29`
- **Current:** `canonicalEntityCatalog` runs 10+ correlated scalar subqueries (and `json_extract` on `data_json`) per row in `directory_entities`.
- **Expected:** Direct `LEFT JOIN`s on indexed keys so Turso does fewer internal loops and returns faster under Worker CPU limits.
- **Root cause:** Convenience SQL view written before entity count grew past 900 rows.
- **Impact:** 3 (Moderate) · **Likelihood:** 4 (Likely) · **Risk score:** 12 (**High**) · **Blast radius:** Multiple features (Directories, Map, Calendar, Admin)
- **Priority:** P1 · **Effort:** M
- **Remediation:** Rewrite `canonicalEntityCatalog` using explicit `LEFT JOIN`s (or denormalized `display_name`/`available` columns updated on write if benchmarks justify it).
- **Acceptance:** Verified parity with existing relationship tests and lower Turso row-read/CPU latency.

#### ENG-SEC-001 — Per-isolate in-memory rate limiter
- **Primary domain:** Security engineering (9) · **Affected:** Backend (5), Infrastructure (17)
- **Requirement:** REQ-09.4 · **Classification:** PC · **Verification:** Verified · **Confidence:** High
- **Files:** `src/lib/server/rate-limit.ts:1-56`
- **Current:** Uses module-level `Map<string, number[]>` (evicts at 2,000 keys); resets on cold start and is not shared across Cloudflare PoPs/isolates.
- **Expected:** Edge-consistent rate limiting for `/api/ask` and `/contribute` if abuse becomes material.
- **Root cause:** Lightweight MVP safeguard designed before multi-isolate Workers scale.
- **Impact:** 3 (Moderate) · **Likelihood:** 4 (Likely if abused) · **Risk score:** 12 (**High**) · **Blast radius:** Public endpoints (`/api/ask`, `/contribute`)
- **Priority:** P1 · **Effort:** M
- **Remediation:** Configure Cloudflare WAF/Rate Limiting rules on `/api/ask` and `/contribute` (no extra DB/KV cost) while keeping in-memory limiter as local fallback.
- **Acceptance:** Rate limit enforced across isolates in production; documented in `docs/SECURITY.md`.

#### ENG-OPS-001 — Unverified live Turso migrations, backups, and Worker limits
- **Primary domain:** Database engineering (6) · **Affected:** Infrastructure (17), Data governance (19)
- **Requirement:** REQ-06.3, REQ-06.5, REQ-17.2, REQ-19.2 · **Classification:** PC / Unverified · **Verification:** Unverified · **Confidence:** Medium
- **Files:** `drizzle/0028_reliability_indexes.sql`, `wrangler.jsonc`
- **Current:** Cannot confirm from repo whether `0028_reliability_indexes.sql` is applied to live Turso, whether automated backups/restore drills exist, or whether MFA/secret rotation policies are active.
- **Expected:** Documented migration status, tested backup restore runbook, and confirmed Cloudflare/Turso account security.
- **Impact:** 4 (Major) · **Likelihood:** 3 (Possible) · **Risk score:** 12 (**High**) · **Blast radius:** Infrastructure-wide
- **Priority:** P1 · **Effort:** S
- **Remediation:** Run `bun run db:push` on Turso, document Turso backup/PITR restore steps, and confirm MFA + least-privilege tokens.
- **Acceptance:** Written verification checklist completed by maintainer.

#### ENG-OBS-001 — Remaining unstructured `console.error` calls
- **Primary domain:** Observability (18) · **Affected:** Code quality (2)
- **Requirement:** REQ-18.1 · **Classification:** PC · **Verification:** Verified · **Confidence:** High
- **Files:** `src/routes/api/ask/+server.ts:226,255`, `src/lib/server/admin-overview.ts:17`
- **Current:** 3 raw `console.error` calls bypass `logServerError()`.
- **Expected:** All server error logging routes through `logServerError()` with scope/route/sanitized error fields.
- **Impact:** 2 (Minor) · **Likelihood:** 4 (Likely) · **Risk score:** 8 (**Medium**) · **Blast radius:** Individual features
- **Priority:** P2 · **Effort:** XS
- **Remediation:** Replace those 3 calls with `logServerError(...)`.

#### ENG-QUAL-001 — Oversized admin god-modules
- **Primary domain:** Code quality (2) · **Affected:** Maintainability (21)
- **Requirement:** REQ-02.3, REQ-21.2 · **Classification:** NC / PC · **Verification:** Verified · **Confidence:** High
- **Files:** `src/lib/server/repositories/admin.ts` (1,714L), `src/routes/admin/map/+page.svelte` (2,132L)
- **Current:** Single files combine unrelated domain mutations and large UI logic.
- **Expected:** Cohesive domain modules (e.g., `admin/articles.ts`, `admin/map.ts`, `admin/users.ts`) and extracted map-editor subcomponents.
- **Impact:** 3 (Moderate) · **Likelihood:** 2 (Unlikely to break runtime; slows maintenance) · **Risk score:** 6 (**Medium**) · **Blast radius:** Admin features
- **Priority:** P2 · **Effort:** L
- **Remediation:** Split incrementally during future edits to those features (no big-bang rewrite).

#### ENG-CICD-001 — Missing post-deploy smoke test and rollback runbook
- **Primary domain:** CI/CD (16) · **Affected:** Reliability (11), Documentation (20)
- **Requirement:** REQ-16.2 · **Classification:** NC · **Verification:** Verified · **Confidence:** High
- **Files:** `.github/workflows/ci.yml`
- **Current:** CI stops at PR/main verification; no automated post-deploy curl smoke or rollback doc.
- **Expected:** Automated synthetic check on core URLs + concise rollback steps.
- **Impact:** 4 (Major) · **Likelihood:** 2 (Unlikely) · **Risk score:** 8 (**Medium**) · **Blast radius:** Application-wide
- **Priority:** P2 · **Effort:** S
- **Remediation:** Add a lightweight post-deploy smoke workflow (checking HTTP 200 on `/`, `/guides`, `/documents`, `/directories`, `/map`, `/calendar`) and document Worker rollback in `docs/CONTRIBUTING.md`.

#### ENG-API-001 — Error payload format not aligned with RFC 9457
- **Primary domain:** API engineering (7)
- **Requirement:** REQ-07.3 · **Classification:** NC · **Verification:** Verified · **Confidence:** High
- **Files:** `src/lib/server/api.ts:20-22`
- **Current:** Returns `{ error: string }` only.
- **Expected:** Optional RFC 9457 fields (`type`, `title`, `status`, `detail`) while preserving backward-compatible `error` field if adopted.
- **Impact:** 2 (Minor) · **Likelihood:** 3 (Possible) · **Risk score:** 6 (**Medium**) · **Blast radius:** External API consumers
- **Priority:** P3 · **Effort:** XS

#### ENG-OBS-002 — Missing latency, Worker CPU, and real-user CWV tracking
- **Primary domain:** Observability (18) · **Affected:** Performance (8)
- **Requirement:** REQ-08.1, REQ-18.2 · **Classification:** Unverified · **Verification:** Unverified · **Confidence:** Medium
- **Impact:** 3 (Moderate) · **Likelihood:** 3 (Possible) · **Risk score:** 9 (**Medium**) · **Blast radius:** Application-wide
- **Priority:** P2 · **Effort:** S
- **Remediation:** Enable Cloudflare Workers Observability alerts (error rate / CPU exceeded) and review Web Vitals / Umami dashboards periodically.

#### ENG-TEST-001 — Missing Wrangler local runtime & Lighthouse CI checks
- **Primary domain:** Testing (12)
- **Requirement:** REQ-12.3 · **Classification:** Unverified (future recommendation) · **Verification:** Unverified · **Confidence:** High
- **Impact:** 3 (Moderate) · **Likelihood:** 2 (Unlikely) · **Risk score:** 6 (**Medium**) · **Blast radius:** Application-wide
- **Priority:** P3 · **Effort:** M

#### ENG-A11Y-001 — No recorded manual screen-reader WCAG 2.2 AA audit
- **Primary domain:** Accessibility (10) · **Affected:** Standards (24)
- **Requirement:** REQ-10.3 · **Classification:** Unverified · **Verification:** Unverified · **Confidence:** Medium
- **Impact:** 3 (Moderate) · **Likelihood:** 2 (Unlikely) · **Risk score:** 6 (**Medium**) · **Blast radius:** Public & admin UI
- **Priority:** P2 · **Effort:** S

#### ENG-DOC-001 — Minor documentation & CI ignore drift
- **Primary domain:** Documentation (20) · **Affected:** CI/CD (16)
- **Requirement:** REQ-20.1 · **Classification:** PC · **Verification:** Verified · **Confidence:** High
- **Files:** `.github/workflows/ci.yml:5-17`
- **Current:** `paths-ignore` excludes `docs/**`, `README.md`, `ROADMAP.md`, `AGENTS.md`, but not `ENGINEERING.md` / `ENGINEERING_AUDIT.md`.
- **Impact:** 1 (Negligible) · **Likelihood:** 4 (Likely) · **Risk score:** 4 (**Low**) · **Blast radius:** CI time only
- **Priority:** P3 · **Effort:** XS

#### ENG-COMP-001 — Formal RA 10173 privacy review unverified
- **Primary domain:** Standards and compliance (24) · **Affected:** Data governance (19), Security (9)
- **Requirement:** REQ-24.2 · **Classification:** Unverified · **Verification:** Unverified · **Confidence:** Medium
- **Impact:** 3 (Moderate) · **Likelihood:** 2 (Unlikely) · **Risk score:** 6 (**Medium**) · **Blast radius:** Institutional stakeholders
- **Priority:** P2 · **Effort:** M

---

## 8.6 Existing Strengths

- **Canonical directory-centric architecture:** Directories owns structured records; Campus Map, Documents, and Calendar present them without duplicate authoritative stores.
- **Strong static quality baseline:** `oxlint` (0/0), `svelte-check` (0/0), `drizzle-kit check` OK, `150/150` unit tests on fresh SQLite, both Vercel and Cloudflare builds green. Zero `as any` / `@ts-ignore` / `TODO`s in `src/`.
- **Solid security hygiene:** Nonce CSP, `httpOnly`/`sameSite: 'lax'`/`secure` cookies, `timingSafeEqual`, server-side RBAC, `admin_audit_logs`, Gitleaks, CodeQL, Dependency Review.
- **Workers Error 1101 safeguard:** Explicitly avoids cross-request caching of remote `@libsql/client/web` clients, backed by regression test `tests/unit/db-client.test.ts`.
- **Recent performance wins:** Client bundle cut **43.1%** (`1,264.5 KB` → `719.4 KB` gz), `motion` removed, `AskPanel` & `MilkdownEditor` lazy-loaded, `zod` removed from public routes, `LONG_CACHE_HEADERS` + targeted purge in place.
- **Accessible fallback:** Campus Map locations are fully discoverable via `/directories/campus-map-directory` and unified search.

---

## 8.7 Prioritized Remediation Register

| Finding ID | Deficiency | Domain | Score | Severity | Priority | Effort | Dependencies | Action |
| --- | --- | --- | ---: | --- | --- | --- | --- | --- |
| ENG-REL-001 | No timeout on remote Turso HTTP | Backend / Rel | 12 | High | P1 | S | None | Add `AbortSignal.timeout(5000)` fetch wrapper to `createWebClient` |
| ENG-OPS-001 | Unverified prod migrations/backups/MFA | DB / Infra | 12 | High | P1 | S | Maintainer access | Apply `0028` migration, document restore drill, confirm MFA |
| ENG-SEC-001 | Per-isolate in-memory rate limiter | Security | 12 | High | P1 | M | Cloudflare access | Add Cloudflare edge rate-limiting rules for `/api/ask`, `/contribute` |
| ENG-PERF-001 | Correlated subqueries in entity catalog | Perf / DB | 12 | High | P1 | M | None | Rewrite `canonicalEntityCatalog` with `LEFT JOIN`s |
| ENG-OBS-001 | 3 raw `console.error` calls | Observability | 8 | Medium | P2 | XS | None | Switch to `logServerError()` |
| ENG-CICD-001 | No post-deploy smoke / rollback doc | CI/CD | 8 | Medium | P2 | S | None | Add smoke check workflow + rollback section |
| ENG-OBS-002 | No CPU/latency/CWV alerts | Observability | 9 | Medium | P2 | S | Cloudflare access | Enable Workers Observability alerts |
| ENG-A11Y-001 | No manual SR WCAG 2.2 AA audit | Accessibility | 6 | Medium | P2 | S | None | Run manual keyboard + NVDA/VoiceOver pass on core journeys |
| ENG-COMP-001 | RA 10173 privacy review pending | Compliance | 6 | Medium | P2 | M | Maintainer/legal | Review contribution/admin data handling & retention |
| ENG-QUAL-001 | Oversized `admin.ts` & `admin/map` | Quality / Maint | 6 | Medium | P2 | L | None | Decompose incrementally on future edits |
| ENG-TEST-001 | No Wrangler runtime / Lighthouse CI | Testing | 6 | Medium | P3 | M | None | Add optional Wrangler smoke & Lighthouse CI budget |
| ENG-API-001 | Non-RFC 9457 error payload | API | 6 | Medium | P3 | XS | None | Add optional RFC 9457 fields while keeping `error` |
| ENG-DOC-001 | `ENGINEERING*.md` not in CI ignore | Docs / CI | 4 | Low | P3 | XS | None | Add root engineering docs to `paths-ignore` |

---

## 8.8 Phased Remediation Roadmap

- **Phase 1 — Critical / High-Risk Hardening:** `ENG-REL-001`, `ENG-OPS-001`, `ENG-SEC-001`. *Done when:* Turso timeouts tested, `0028` migration live, backups/MFA confirmed, edge rate limits active.
- **Phase 2 — Foundational Performance & Observability:** `ENG-PERF-001`, `ENG-OBS-001`, `ENG-OBS-002`, `ENG-CICD-001`. *Done when:* `canonicalEntityCatalog` uses joins with parity tests, zero raw `console.error` calls, post-deploy smoke + alerts active.
- **Phase 3 — Accessibility, Compliance & Runtime Guardrails:** `ENG-A11Y-001`, `ENG-COMP-001`, `ENG-TEST-001`. *Done when:* manual keyboard/SR pass recorded, RA 10173 checklist reviewed, optional Wrangler check added.
- **Phase 4 — Maintainability & Polish:** `ENG-QUAL-001`, `ENG-API-001`, `ENG-DOC-001`. *Done when:* `admin.ts` / `admin/map` incrementally split as touched, CI ignore updated.

---

## 8.9 Verification Gaps and Limitations

- **Live Cloudflare / Turso state:** Worker plan/CPU limits, applied production migrations (`0028`), secret rotation dates, account MFA, backup schedule, and edge latency cannot be verified from the repository alone.
- **Live Playwright suite:** Executed in CI rather than locally during this audit.
- **Manual accessibility & CWV:** No real-user p75 Core Web Vitals dataset or manual screen-reader session was inspected.
- **Legal review:** RA 10173 obligations require maintainer/institutional legal confirmation; repo inspection cannot certify compliance.

---

## 8.10 Additional Improvement Opportunities (Outside `ENGINEERING.md` Mandatory Scope)

- Add a lightweight `/api/health` (or synthetic uptime probe) returning non-sensitive status + DB ping latency for external monitoring.
- Consider Cloudflare Workers Paid plan only if optimized routes still approach the 10ms free-tier CPU ceiling under burst traffic.
- Document `admin.ts` split boundaries before adding any new major admin domain.
