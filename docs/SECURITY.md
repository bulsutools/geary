# Security Architecture & Standards

This specification defines Geary's security baseline using **OWASP ASVS 5.0 Level 1** for concrete application controls and **lightweight STRIDE** for feature-level threat modeling.

## 1. Scope and Trust Boundaries

Geary has three primary trust boundaries:

| Boundary | Routes / Components | Trust & Access Model |
| :--- | :--- | :--- |
| **B1: Public Portal & JSON APIs** | `/`, `/articles/*`, `/calendar`, `/map`, `/api/v1/*`, `/search-index.json`, `/ask-index.json` | Unauthenticated, read-only, edge-cached (`Cache-Control`); `/contribute` accepts validated public submissions separately and uses `no-store`. |
| **B2: Ask Geary AI Proxy** | `POST /api/ask` (`src/routes/api/ask/+server.ts`) | Unauthenticated public input forwarded to Cloudflare Workers AI; stateless (`no-store`). |
| **B3: Admin Dashboard & Turso DB** | `/admin/*`, `src/hooks.server.ts`, `src/lib/server/auth.ts`, `src/lib/server/repositories/` | GitHub OAuth + HMAC-SHA256 cookie session + RBAC (`admin` / `editor`) + Turso/libSQL writes. |

## 2. Adopted Standards

- **OWASP ASVS 5.0 Level 1:** Geary's mandatory baseline across applicable chapters (`V1`–`V4`, `V6`–`V16`). Chapters `V5` (File Handling—no user file uploads) and `V17` (WebRTC) are not applicable.
- **STRIDE (Feature-Level):** Applied as a lightweight threat check whenever adding or modifying authentication, database mutations, or external AI/API surfaces. Routine article or styling PRs do not require a new STRIDE pass.

## 3. STRIDE Threat Model

| Category | Threat in Geary | Mitigations & Code Locations | Residual Gap |
| :--- | :--- | :--- | :--- |
| **Spoofing** | Forged `/admin` session cookie, OAuth CSRF, or editor password/invite hijack | `geary_admin_session` signed with Web Crypto HMAC-SHA256 + `timingSafeEqual` (`src/lib/server/auth.ts`); single-use `geary_oauth_state` cookie on `/admin/auth/callback`; `PBKDF2-SHA256` (`100_000` iterations, 12–128 char passwords) for editors; SHA-256 hashed 48h single-use invite tokens (`editor_invites`). | None |
| **Tampering** | Stored XSS via admin Markdown, unsafe link schemes, or `/api/ask` source spoofing | Raw HTML escaped and unsafe link schemes (`javascript:`, `data:`) stripped in `compileArticle()` (`src/lib/server/markdown.ts`); `sanitizeSources()` restricts `/api/ask` source URLs to allowlisted internal prefixes; Drizzle parameterized queries prevent SQLi. | None |
| **Repudiation** | Unattributed edits or deletions in `/admin` | `admin_audit_logs` records actor `githubLogin`, action, target, and timestamp across admin mutations. | None |
| **Information Disclosure** | Leaked secrets, cached `/admin` responses, or MIME sniffing/framing | `gitleaks` CI scan; `cache-control: no-store` on `/admin/*` and `/api/ask`; `httpOnly`, `sameSite: 'lax'`, `secure` (HTTPS) cookies; `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy` (`src/hooks.server.ts`); per-request nonce `Content-Security-Policy` (`vite.config.ts`, `src/app.html`). | None |
| **Denial of Service** | Workers AI quota exhaustion, oversized `/api/ask` payloads, or login brute-force | `MAX_QUERY_LENGTH = 500`, `MAX_SOURCES = 8`, `MAX_SOURCE_TEXT = 4000`, `MAX_ANSWER_TOKENS = 700` in `src/routes/api/ask/+server.ts`; sliding-window rate limiting (`20 req/min` per IP on `POST /api/ask`, `15 req/min` per IP on `/admin/auth/callback`, `10 req/min` per IP on `/admin/invite/*` and `?/password`, plus `10 req/15min` per email on `?/password`) via `src/lib/server/rate-limit.ts`. | Distributed edge rate limiting (Cloudflare WAF) |
| **Elevation of Privilege** | `editor` reaching `/admin/users` or retaining access after removal | `resolveAdminRole()` (admin-only) and `resolveEditorUser()` re-verified on every `/admin` request in `src/hooks.server.ts` (revoked users have cookie cleared); `/admin/users` enforces `admin` role (`tests/unit/security.test.ts`, `tests/e2e/security.spec.ts`). | None |

## 4. OWASP ASVS 5.0 Level 1 Control Mapping

| ASVS 5.0 Chapter | Current Implementation | Status | Verification |
| :--- | :--- | :--- | :--- |
| **V1: Encoding & Sanitization** | Svelte template auto-escaping; `renderAskAnswerHtml()` escapes HTML; `compileArticle()` in `src/lib/server/markdown.ts` escapes raw HTML tokens and blocks unsafe URI schemes. | Pass | `tests/unit/security.test.ts`, `tests/e2e/smoke.spec.ts` (`TC-SEC-01`) |
| **V2: Validation & Business Logic** | Zod schemas (`src/lib/content-schema.ts`); `/api/ask` payload clamping (`src/routes/api/ask/+server.ts`); `/api/v1/*` query param validation. | Pass | `tests/unit/content.test.ts`, `tests/unit/api.test.ts` |
| **V3: Web Frontend Security** | `applySecurityHeaders()` in `src/hooks.server.ts` (`nosniff`, `DENY`, `Referrer-Policy`, `Permissions-Policy`); nonce-based `Content-Security-Policy` in `vite.config.ts` + `src/app.html`; `httpOnly` + `sameSite: 'lax'` cookies. | Pass | `tests/e2e/security.spec.ts` |
| **V4: API & Web Service** | JSON content-type enforcement, `cache-control: no-store` on `/api/ask`, sliding-window rate limiting (`src/lib/server/rate-limit.ts`), explicit CORS allow headers on `/api/v1/*`. | Pass | `tests/unit/api.test.ts`, `tests/unit/security.test.ts` |
| **V6–V7: Auth & Session Management** | GitHub OAuth (admins only); PBKDF2-SHA256 email/password + 48h SHA-256 hashed single-use invite tokens (editors only) with per-IP and per-email rate limiting; 7-day `exp` (`SESSION_TTL_MS`), HMAC-SHA256 verification, and server-side role re-check/revocation. | Pass | `tests/unit/security.test.ts`, `tests/e2e/security.spec.ts` |
| **V8: Authorization** | Fail-closed `/admin` guard in `src/hooks.server.ts`; `resolveAdminRole()` (admin-only) vs `resolveEditorUser()`; `admin` RBAC on `/admin/users`. | Pass | `tests/unit/security.test.ts`, `tests/e2e/security.spec.ts` |
| **V9–V10: Tokens & OAuth** | HMAC-signed self-contained session token with `timingSafeEqual`; OAuth `state` parameter bound to `geary_oauth_state` cookie. | Pass | `tests/unit/security.test.ts`, `tests/e2e/security.spec.ts` |
| **V11–V12: Crypto & TLS** | Web Crypto SHA-256 HMAC with `MIN_SESSION_SECRET_LENGTH = 32` (`isValidSessionSecret()`); HTTPS-only `secure` cookie flag when `url.protocol === 'https:'`; TLS terminated by Vercel/Cloudflare. | Pass | `src/lib/server/auth.ts`, `tests/unit/security.test.ts` |
| **V13–V14: Config & Data Protection** | Secrets injected via env/bindings (`resolveAuthEnv()`); `no-store` on `/admin`, `/contribute`, and `/api/ask`; optional contributor contact details are stored privately and accessible to authorized reviewers. | Pass | `gitleaks` in `.github/workflows/ci.yml` |
| **V15: Secure Coding & Dependencies** | `oxlint`, `svelte-check`, `bun audit --audit-level=high`, GitHub CodeQL SAST. | Pass | `.github/workflows/ci.yml`, `codeql.yml`, `dependency-review.yml` |
| **V16: Logging & Error Handling** | `admin_audit_logs` tracks admin mutations; public errors return generic messages without stack traces. | Pass | `tests/unit/admin.test.ts` |

## 5. Future Hardening (Optional)

1. **Distributed edge rate limiting:** Add Cloudflare WAF rate-limiting rules on `POST /api/ask` and `/admin/auth/callback` to complement the per-isolate sliding-window limiter in `src/lib/server/rate-limit.ts`.

## 6. Secret Inventory and Rotation

| Secret | Used By | Rotation Impact |
| :--- | :--- | :--- |
| `SESSION_SECRET` | `src/lib/server/auth.ts` | Immediately invalidates all active `/admin` sessions (admins re-authenticate via GitHub). |
| `GITHUB_CLIENT_SECRET` | `/admin/login`, `/admin/auth/callback` | Breaks new OAuth logins until updated in Vercel/Cloudflare env vars; existing sessions remain valid. |
| `TURSO_AUTH_TOKEN` | `src/lib/server/db/` | Breaks all DB reads/writes until updated in runtime environment secrets. |
| `CLOUDFLARE_AI_API_TOKEN` | `POST /api/ask` (local dev fallback) | Local dev AI testing only; production Workers use the `AI` binding. |

## Contribution form security

The public contribution form validates bounded fields and HTTP(S) links, checks Cloudflare Turnstile on the server before storage, and uses process-local rate limiting as supplementary protection. A verification failure or outage fails closed. The Contributions dashboard is private and no-store; administrators and editors can review, while deletion requires the administrator role. Audit records omit submission content and contact details. Turnstile secrets remain server-side.
