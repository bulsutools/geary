# Geary Operations Runbook

Operational procedures for production Cloudflare Workers (`geary.bulsu.tools`) and Turso/libSQL. Repository docs never authorize automatic production mutations; maintainers execute production steps explicitly.

## 1. Migration & Index Verification (`ENG-OPS-001`)

- **Latest migration in repo:** `drizzle/0028_reliability_indexes.sql` (7 non-destructive `CREATE INDEX IF NOT EXISTS` statements).
- **Safe rollout workflow:**
  1. Confirm `bunx drizzle-kit check` passes locally/CI.
  2. Take/verify a Turso backup snapshot or note the current Point-in-Time Recovery (PITR) timestamp.
  3. Inspect applied migrations on Turso before running `bun run db:push` (do **not** run blindly against prod).
  4. Verify indexes exist: `SELECT name, tbl_name FROM sqlite_master WHERE type='index' ORDER BY tbl_name, name;`
  5. Deploy application code only after backward-compatible migrations succeed.
- **External checks status:**
  - [x] **Maintainer-attested:** All 7 indexes from `drizzle/0028_reliability_indexes.sql` confirmed against the live production database schema (`articles_category`, `calendar_events_lifecycle`, `directory_collections_legacy_article_slug`, `directory_records_directory_slug`, `documents_legacy_article_slug`, `map_colleges_building_id`, `map_locations_building_id`).
  - [ ] Confirm Turso automated backup / PITR retention is enabled on the production database plan.
  - [ ] Run isolated database restoration drill (Section 2).

## 2. Backup & Restoration Drill

1. Create an isolated temporary Turso branch/database from a backup or PITR timestamp.
2. Run read-only integrity checks (`PRAGMA integrity_check;`, row counts across `articles`, `documents`, `directory_collections`, `directory_records`, `calendar_events`, `map_buildings`, `map_locations`).
3. Verify the app boots against the restored isolated database (never point a drill at live production).
4. Record drill date, recovery point objective (RPO), and recovery time objective (RTO) in maintainer notes.
5. Delete the temporary drill database once verified.

## 3. Application & Configuration Rollback (`ENG-CICD-001`)

- **Cloudflare Worker rollback:** In Cloudflare Dashboard → Workers & Pages → `geary` → Deployments, roll back to the previous known-good version ID (or `npx wrangler rollback` with maintainer auth).
- **Git/CI rollback:** Revert the offending commit on `main` via a new PR (`git revert <sha>`) — never force-push `main`.
- **Database compatibility:** Prefer expand-and-contract migrations so rolling back the Worker remains compatible with the current schema.
- **Post-rollback checks:** Run the `Post-Deploy Smoke` GitHub Actions workflow against `https://geary.bulsu.tools` and purge affected CDN URLs if stale error responses were cached.

## 4. Edge Rate Limiting (`ENG-SEC-001`)

The in-memory limiter in `src/lib/server/rate-limit.ts` is **per-isolate only** (defense-in-depth for local dev and single-isolate bursts). Configure Cloudflare WAF Rate Limiting rules at the zone level for edge enforcement (avoiding extra KV/Durable Object costs):

- `POST /api/ask`: e.g. 20 requests / 1 minute per IP (return HTTP `429`), tuned so shared campus NAT networks are not blocked.
- `POST /contribute`: e.g. 10 requests / 5 minutes per IP (paired with server-side Turnstile verification).

*Blocked externally: maintainer reported access to the `bulsu.tools` Cloudflare zone is currently unavailable. Existing per-isolate in-memory limiting remains active until zone access is granted.*

## 5. Observability & Alerts (`ENG-OBS-002`)

- **Logs:** All server errors emit structured JSON via `src/lib/server/log.ts` (`level`, `ts`, `scope`, `route`, `requestId`/`cf-ray`, `status`, sanitized `error.name`/`message`). Never log secrets, cookies, or PII.
- **Wrangler config (`wrangler.jsonc`):** Version-controlled `observability` enabled (`redact_query_string: true`, `logs.enabled: true`, `invocation_logs: true`, `head_sampling_rate: 1`, `persist: true`, `traces.enabled: false`, `issues.enabled: true`).
- **Cloudflare Workers Observability checklist:**
  - [x] Version-controlled Workers Logs, invocation logging, query-string redaction, and Workers Issues in `wrangler.jsonc`.
  - [ ] Verify alert notifications for `Worker exceeded CPU time limit` and elevated HTTP `5xx` rate once deployed.
  - [ ] Review Worker plan limits (free tier: 10ms CPU/request) vs. p99 CPU time on `/`, `/guides`, `/documents/[slug]`, `/directories/[slug]`, `/calendar`, `/map`.
- **Product analytics & CWV:** Use Umami for privacy-respecting traffic metrics; review real-user Core Web Vitals (p75 targets in `ENGINEERING.md`) when sufficient data exists. Do not substitute lab tests for real-user p75 metrics.

## 6. Account Security Checklist

- [ ] MFA enforced on Cloudflare, Turso, GitHub, and Vercel maintainer accounts.
- [ ] Least-privilege scoped API tokens (`CLOUDFLARE_API_TOKEN` scoped to Zone Cache Purge only).
- [ ] Periodic rotation schedule documented for `SESSION_SECRET`, `TURSO_AUTH_TOKEN`, `GITHUB_CLIENT_SECRET`, and `CLOUDFLARE_API_TOKEN`.
