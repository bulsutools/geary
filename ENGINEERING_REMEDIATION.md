# Geary Engineering Remediation Register

Tracks incremental remediation of the 13 findings established in [ENGINEERING_AUDIT.md](ENGINEERING_AUDIT.md) (baseline revision `bc19c73`). `ENGINEERING_AUDIT.md` is preserved unchanged as the historical assessment.

## Remediation Register

| Finding ID | Phase | Orig. Status | Orig. Risk | Current Status | Changes | Evidence | Residual Risk | Next Action / Blocker |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **ENG-REL-001** | 1 | PC / NC | High (12) | **Verified** | Added `createTimeoutFetch(5000)` with `AbortSignal.any` signal composition to `createWebClient` (no automatic retries; remote client remains uncached for Error 1101) | `src/lib/server/db/index.ts`, `tests/unit/db-client.test.ts` (timeout + caller abort tests) | Low (remote Turso latency spikes still fail fast as `503`) | None |
| **ENG-OPS-001** | 1 | PC / Unverified | High (12) | **Blocked** (indexes attested, backup/MFA pending) | Created `docs/OPERATIONS.md`. Maintainer confirmed all 7 indexes from `drizzle/0028_reliability_indexes.sql` exist on live Turso. | `docs/OPERATIONS.md`, `drizzle/0028_reliability_indexes.sql` | Low–Med (PITR/restore drill & MFA unverified) | Maintainer: confirm Turso PITR/backup drill + account MFA |
| **ENG-SEC-001** | 1 | PC | High (12) | **Blocked** (`bulsu.tools` zone access unavailable) | Documented Cloudflare WAF Rate Limiting rules for `/api/ask` & `/contribute`; in-memory limiter retained | `docs/OPERATIONS.md` §4, `src/lib/server/rate-limit.ts` | Medium (per-isolate only until WAF rules active) | Maintainer: configure WAF rules when `bulsu.tools` zone access is available |
| **ENG-PERF-001** | 2 | PC | High (12) | **Verified** | Replaced 10+ correlated scalar subqueries in `canonicalEntityCatalog` with explicit indexed `LEFT JOIN`s. Local SQLite benchmark (831 entities, 20-run avg): `avgCatalogMs` `5.34ms`, `avgEventPrefixMs` `1.35ms` (5.2× faster than full map `7.08ms`), all joins use PK/autoindex `SEARCH ... LEFT-JOIN`. | `src/lib/server/directories/entity-catalog.ts`, `tests/unit/reliability.test.ts` | Low (live Turso p99 unmeasured) | Monitor Turso latency post-deploy |
| **ENG-OBS-001** | 2 | PC | Medium (8) | **Verified** | Replaced all 3 raw `console.error` calls with `logServerError()`, guarded by automated scan test in `tests/unit/runtime-guardrails.test.ts` | `src/routes/api/ask/+server.ts`, `src/lib/server/admin-overview.ts`, `tests/unit/runtime-guardrails.test.ts` | Low | None |
| **ENG-OBS-002** | 2 | Unverified | Medium (9) | **Implemented** (alerts pending) | Version-controlled `observability` block added to `wrangler.jsonc` (`redact_query_string: true`, `logs.enabled: true`, `invocation_logs: true`, `persist: true`, `issues.enabled: true`) + guardrail test | `wrangler.jsonc`, `docs/OPERATIONS.md` §5, `tests/unit/runtime-guardrails.test.ts` | Low–Med (alert routing unverified) | Maintainer: confirm Workers Issues/CPU alerts in Cloudflare Dashboard |
| **ENG-CICD-001** | 2 | NC | Medium (8) | **Implemented** | Added manual/callable `.github/workflows/post-deploy-smoke.yml` (9 core routes, bounded retries, non-empty 200 assertion) + rollback runbook | `.github/workflows/post-deploy-smoke.yml`, `docs/OPERATIONS.md` §3 | Low (manual trigger until hooked to deploy webhook) | Maintainer: run after deploy / hook to deploy event |
| **ENG-A11Y-001** | 3 | Unverified | Medium (6) | **Implemented** (auto+kb pass, SR pending) | Ran live Playwright WCAG 2.2 AA audit across 13 routes (light & dark), 375px reflow, target-size, reduced-motion, and keyboard flows. **Found & fixed** WCAG 2.5.8 `target-size` defect on `/calendar` event bars (22px → 24px via `my-0 min-h-6` in `CalendarMonthGrid.svelte:188`). Re-verified **0 violations** light & dark. | Live Playwright run (13/13 routes, 0 axe violations, 0 mobile overflow, skip link / `/` search / modal Enter+Esc focus restore / `aria-live` count / `aria-pressed` verified) | Low (automated + keyboard verified; real screen-reader speech output untested) | Maintainer: quick NVDA/VoiceOver/Orca listen-through of checklist below |
| **ENG-COMP-001** | 3 | Unverified | Medium (6) | **Implemented** (policy published; automated purge & formal legal review pending) | Audited `/privacy`, `/contribute`, `contributions.ts`, `schema.ts`, `wrangler.jsonc` (`redact_query_string: true`), cookies, Umami, Turnstile, Ask AI. Updated `src/routes/privacy/+page.svelte` to disclose dashboard accounts/audit logs, signed cookie attributes, query-string redaction, transient IP rate limiting, RA 10173 rights + NPC complaint right, privacy contact (`geary.contact@gmail.com`), and maintainer-proposed retention schedule. | `src/routes/privacy/+page.svelte`, `wrangler.jsonc`, `src/lib/server/repositories/contributions.ts`, privacy inventory below | Low (manual enforcement until automated cleanup exists; formal legal review optional/pending) | Implement periodic retention cleanup if needed; confirm formal legal/DPO status if required |
| **ENG-TEST-001** | 3 | Unverified | Medium (6) | **Implemented** (partial — Wrangler runtime smoke pending) | Added deterministic `tests/unit/runtime-guardrails.test.ts` (static guardrails: `wrangler.jsonc` observability/redaction, zero raw `console.error`, and decomposed `admin.ts` barrel exports) with zero new deps. Static guardrails and `build:cloudflare` do **not** replace live Wrangler/workerd runtime smoke testing. | `tests/unit/runtime-guardrails.test.ts`, `bun run build:cloudflare` | Low–Med (Workers-only runtime behavior not yet smoke-tested in CI/Wrangler) | Add a Wrangler local runtime smoke test (e.g. `wrangler dev` + route health check) |
| **ENG-QUAL-001** | 4 | NC / PC | Medium (6) | **Implemented** (partial — `admin/map` undecomposed) | Decomposed monolithic `src/lib/server/repositories/admin.ts` (1,714L) into 7 cohesive domain modules (`shared`, `articles`, `calendar`, `map`, `users`, `documents`, `directories`) + 8-line backward-compatible barrel. `src/routes/admin/map/+page.svelte` (2,132L) remains undecomposed. | `src/lib/server/repositories/admin.ts`, `src/lib/server/repositories/admin/*.ts`, `tests/unit/runtime-guardrails.test.ts` | Medium (`admin/map/+page.svelte` remains 2,132L) | Decompose `src/routes/admin/map/+page.svelte` into focused editor subcomponents |
| **ENG-API-001** | 4 | NC | Medium (6) | **Verified** | Updated `apiError()` to emit RFC 9457 fields (`type`, `title`, `status`, `detail`) alongside legacy `error` field | `src/lib/server/api.ts`, `tests/unit/reliability.test.ts` | Low | None |
| **ENG-DOC-001** | 4 | PC | Low (4) | **Verified** | Added `ENGINEERING.md`, `ENGINEERING_AUDIT.md`, and `ENGINEERING_REMEDIATION.md` to CI `paths-ignore` | `.github/workflows/ci.yml` | None | None |

---

## Technical Privacy Inventory (`ENG-COMP-001`, for RA 10173 Review)

*Technical facts only — does not establish legal retention periods or certify compliance.*

| Data Category | Storage / Processor | Purpose | Publicly Exposed? |
| --- | --- | --- | --- |
| Admin GitHub login, role, avatar | Turso `admin_users` + `HttpOnly` signed session cookie | Admin authentication & RBAC | No |
| Editor email, name, position, password hash | Turso `editor_users` / `editor_invites` | Editor authentication & onboarding | No |
| Admin audit logs (`actor_login`, action, summary) | Turso `admin_audit_logs` | Change accountability | No |
| Contribution submissions (message + optional email) | Turso `contributions` | Review student corrections | No |
| Turnstile verification token | Sent server-side to Cloudflare Turnstile API | Abuse prevention | No |
| Client IP (transient) | In-memory `Map` in `rate-limit.ts` (never persisted to DB) | Burst rate limiting | No |
| Privacy-respecting page metrics | Umami (`cloud.umami.is`) | Product analytics | No |

**Privacy contact:** `geary.contact@gmail.com`

**Maintainer-proposed retention schedule (published on `/privacy`):**
- Resolved `contributions`: 90 days
- `admin_audit_logs`: 12 months
- Expired `editor_invites`: 30 days after expiration
- Former editor account info (`editor_users`): 30 days after closure, subject to justified exceptions
- Active admin/editor accounts (`admin_users`, `editor_users`): duration of authorization
- Rate-limiting IP info (`rate-limit.ts`): until applicable rate-limiting window expires
- Ask Geary prompts (`/api/ask`): no application-side retention by default
- Observability logs: shortest practical provider-supported period
- Backups: applicable recovery retention period

**Remaining follow-ups:** Automated retention enforcement/purge job is not yet implemented (enforced manually for now); formal legal/RA 10173 counsel review and any institutional DPO designation remain separate from maintainer policy approval.

---

## Manual WCAG 2.2 AA Verification Checklist (`ENG-A11Y-001`)

Run with keyboard-only + NVDA or VoiceOver (light & dark mode, 375px & 1280px):
- [ ] Homepage (`/`) & unified search: open via `/`, arrow-key select, `Escape` closes and restores focus.
- [ ] Student Guides (`/guides`, `/guides/[slug]`): category chips `aria-pressed`, heading order, TOC jump focus.
- [ ] Documents (`/documents`, `/documents/[slug]`): sortable column headers (`aria-sort`), mobile sort chips.
- [ ] Directories (`/directories`, `/directories/[slug]`): modal open/close focus restoration, `Showing X of Y` live announcement.
- [ ] Academic Calendar (`/calendar`): month navigation, event modal/popover keyboard dismissal.
- [ ] Campus Map (`/map`) + `/directories/campus-map-directory`: non-visual discovery of buildings/offices.
- [ ] Admin login & core editor forms: labeled fields, error messages linked, visible focus rings.

---

## Before-and-After Summary

| Metric | Audit Baseline (`bc19c73`) | After Remediation |
| --- | --- | --- |
| Findings verified/closed in repo | 0 / 13 | **5 / 13** (`ENG-REL-001`, `ENG-PERF-001`, `ENG-OBS-001`, `ENG-API-001`, `ENG-DOC-001`) |
| Findings implemented (partial / pending verification) | 0 / 13 | **6 / 13** (`ENG-OBS-002`, `ENG-CICD-001`, `ENG-A11Y-001`, `ENG-COMP-001`, `ENG-TEST-001`, `ENG-QUAL-001`) |
| Findings blocked on external access/legal | 0 / 13 | **2 / 13** (`ENG-OPS-001`, `ENG-SEC-001`) |
| Findings intentionally deferred | 0 / 13 | **0 / 13** |
| High-risk repo-side gaps remaining | 4 | **0 repo-side** (2 external ops/WAF checks pending) |
| Raw `console.error` calls in `src/` | 3 | **0** (all route through `logServerError`) |
| Remote Turso HTTP timeout | None | **5,000 ms** (`AbortSignal.timeout` + caller signal composition) |
| Client error payload standard | `{ error }` only | RFC 9457 (`type`, `title`, `status`, `detail`) + legacy `error` |
