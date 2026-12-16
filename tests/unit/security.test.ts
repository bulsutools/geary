/// <reference types="bun" />
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { unlinkSync } from 'node:fs';
import { resolve } from 'node:path';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { parseCitedAnswer, renderAskAnswerHtml } from '../../src/lib/ask';
import { compileArticle } from '../../src/lib/server/markdown';
import { checkRateLimit, resetRateLimits } from '../../src/lib/server/rate-limit';
import {
  createSessionToken,
  hashPassword,
  isValidSessionSecret,
  parseAllowlistedUsernames,
  resolveAdminRole,
  resolveEditorUser,
  verifyPassword,
  verifySessionToken,
} from '../../src/lib/server/auth';
import { getDb } from '../../src/lib/server/db';
import {
  acceptEditorInvite,
  authenticateEditor,
  createEditorInvite,
  deleteAdminUser,
  deleteArticle,
  deleteEditorUser,
  getAdminOverview,
  getValidEditorInvite,
  listAdminUsers,
  listEditorUsers,
  updateCalendarMeta,
  upsertAdminUser,
  upsertArticle,
  upsertCalendarEvent,
} from '../../src/lib/server/repositories/admin';

const TEST_DB_PATH = resolve(import.meta.dir, '.tmp-security.db');
const TEST_ENV = { TURSO_DATABASE_URL: `file:${TEST_DB_PATH}` };
const TEST_SECRET = 'security-test-secret-0123456789abcdef';

function encodeBase64Url(value: string): string {
  return btoa(value).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

describe('Security: auth, session integrity, RBAC, and DB input hardening', () => {
  beforeAll(async () => {
    const db = await getDb(TEST_ENV);
    await migrate(db, { migrationsFolder: resolve(import.meta.dir, '../../drizzle') });
  });

  afterAll(() => {
    for (const suffix of ['', '-wal', '-shm']) {
      try {
        unlinkSync(`${TEST_DB_PATH}${suffix}`);
      } catch {
        // Ignore missing temp files
      }
    }
  });

  test('rejects forged, malformed, expired, and privilege-tampered session tokens', async () => {
    const valid = await createSessionToken({ githubLogin: 'editor1', role: 'editor' }, TEST_SECRET);
    const [, validSig] = valid.split('.');

    expect(await verifySessionToken(undefined, TEST_SECRET)).toBeNull();
    expect(await verifySessionToken('', TEST_SECRET)).toBeNull();
    expect(await verifySessionToken(valid, '')).toBeNull();
    expect(await verifySessionToken('no-dot-separator', TEST_SECRET)).toBeNull();
    expect(await verifySessionToken(`${valid.slice(0, -1)}`, TEST_SECRET)).toBeNull();
    expect(await verifySessionToken(`not-base64.${validSig}`, TEST_SECRET)).toBeNull();

    // Tampered payload: attempt privilege escalation from editor -> admin with original signature
    const escalatedPayload = encodeBase64Url(
      JSON.stringify({ githubLogin: 'editor1', role: 'admin', exp: Date.now() + 60_000 }),
    );
    expect(await verifySessionToken(`${escalatedPayload}.${validSig}`, TEST_SECRET)).toBeNull();

    // Expired token
    const expired = await createSessionToken({ githubLogin: 'admin1', role: 'admin' }, TEST_SECRET, -1);
    expect(await verifySessionToken(expired, TEST_SECRET)).toBeNull();
  });

  test('enforces allowlist normalization and DB role revocation', async () => {
    const allowlist = parseAllowlistedUsernames(' @RootAdmin , CoAdmin ');
    expect(allowlist.has('rootadmin')).toBe(true);
    expect(allowlist.has('coadmin')).toBe(true);
    expect(allowlist.has('')).toBe(false);

    await upsertAdminUser('@temp-admin', 'rootadmin', TEST_ENV);
    expect(await resolveAdminRole('TEMP-ADMIN', TEST_ENV)).toBe('admin');

    await upsertAdminUser('@sole-admin', 'rootadmin', TEST_ENV);
    await deleteAdminUser('temp-admin', 'rootadmin', TEST_ENV);
    expect(await resolveAdminRole('temp-admin', TEST_ENV)).toBeNull();
  });

  test('blocks invalid GitHub usernames, self-deletion, and deleting the last DB admin', async () => {
    for (const badHandle of ['', '   ', '../evil', 'alice; DROP TABLE', 'user name', 'a/b']) {
      await expect(upsertAdminUser(badHandle, 'rootadmin', TEST_ENV)).rejects.toThrow();
    }

    // Self-deletion blocked (even with @ or mixed case)
    await expect(deleteAdminUser('@Sole-Admin', 'sole-admin', TEST_ENV)).rejects.toThrow(
      /cannot remove your own account/i,
    );

    // Deleting the last remaining admin blocked
    await expect(deleteAdminUser('sole-admin', 'rootadmin', TEST_ENV)).rejects.toThrow(
      /last remaining admin/i,
    );

    // Adding a second admin allows removing the first
    await upsertAdminUser('backup-admin', 'sole-admin', TEST_ENV);
    await deleteAdminUser('sole-admin', 'backup-admin', TEST_ENV);
    const remaining = await listAdminUsers(TEST_ENV);
    expect(remaining.map((u) => u.githubLogin)).toEqual(['backup-admin']);
  });

  test('hashes editor passwords with PBKDF2 and enforces single-use invite provisioning', async () => {
    const strongPass = 'Correct-Horse-Battery-1!';
    const hash = await hashPassword(strongPass);
    expect(hash.startsWith('pbkdf2_sha256$100000$')).toBe(true);
    expect(await verifyPassword(strongPass, hash)).toBe(true);
    expect(await verifyPassword('Wrong-Password-1!', hash)).toBe(false);

    const invite = await createEditorInvite('Editor.Test@bulsu.edu.ph', 'backup-admin', TEST_ENV);
    expect(invite.email).toBe('editor.test@bulsu.edu.ph');
    expect(await getValidEditorInvite(invite.rawToken, TEST_ENV)).not.toBeNull();

    // Weak passwords (short or missing uppercase/digit/special) rejected
    await expect(acceptEditorInvite(invite.rawToken, 'short', TEST_ENV)).rejects.toThrow();
    await expect(acceptEditorInvite(invite.rawToken, 'alllowercase123!', TEST_ENV)).rejects.toThrow();
    await expect(acceptEditorInvite(invite.rawToken, 'NoSpecialChar123', TEST_ENV)).rejects.toThrow();

    // Accept invite once with compliant password
    const accepted = await acceptEditorInvite(
      invite.rawToken,
      'Strong-Editor-Pass-123!',
      TEST_ENV,
    );
    expect(accepted.email).toBe('editor.test@bulsu.edu.ph');

    // Token cannot be reused
    expect(await getValidEditorInvite(invite.rawToken, TEST_ENV)).toBeNull();
    await expect(
      acceptEditorInvite(invite.rawToken, 'Another-Strong-Pass-1!', TEST_ENV),
    ).rejects.toThrow();

    // Editor authenticates with email + password and fails with wrong password
    expect(await authenticateEditor('editor.test@bulsu.edu.ph', 'Wrong-Pass-123!', TEST_ENV)).toBeNull();
    expect(
      await authenticateEditor('EDITOR.TEST@bulsu.edu.ph', 'Strong-Editor-Pass-123!', TEST_ENV),
    ).toEqual({ email: 'editor.test@bulsu.edu.ph' });
    expect(await resolveEditorUser('editor.test@bulsu.edu.ph', TEST_ENV)).toBe('editor');

    // Removing editor revokes access
    const editors = await listEditorUsers(TEST_ENV);
    expect(editors.length).toBe(1);
    await deleteEditorUser(editors[0].id, 'backup-admin', TEST_ENV);
    expect(await resolveEditorUser('editor.test@bulsu.edu.ph', TEST_ENV)).toBeNull();

    // Content-only overview for editors excludes user/invite audit logs
    const editorOverview = await getAdminOverview(TEST_ENV, { contentOnly: true });
    expect(
      editorOverview.logs.some(
        (l) =>
          l.entityType === 'admin_user' ||
          l.entityType === 'editor_user' ||
          l.entityType === 'editor_invite',
      ),
    ).toBe(false);
  });

  test('rejects path traversal slugs and non-HTTP URL schemes in articles and calendar metadata', async () => {
    for (const badSlug of ['../etc/passwd', 'foo/bar', 'bad slug!', 'a..b', '']) {
      await expect(
        upsertArticle(
          {
            slug: badSlug,
            title: 'Bad Slug',
            category: 'academics',
            updatedDate: '2026-12-16',
            body: 'Body',
          },
          'backup-admin',
          TEST_ENV,
        ),
      ).rejects.toThrow();
    }

    await expect(
      upsertArticle(
        {
          slug: 'xss-source-url',
          title: 'XSS Source',
          category: 'academics',
          updatedDate: '2026-12-16',
          sources: [{ label: 'Evil', url: 'javascript:alert(1)' }],
          body: 'Body',
        },
        'backup-admin',
        TEST_ENV,
      ),
    ).rejects.toThrow();

    await expect(
      updateCalendarMeta(
        {
          academicYear: '2026-2027',
          sourceLabel: 'Official',
          sourceUrl: 'data:text/html,<script>alert(1)</script>',
          presidentialNote: 'Note',
        },
        'backup-admin',
        TEST_ENV,
      ),
    ).rejects.toThrow();
  });

  test('parameterizes SQL injection payloads safely across Drizzle repositories', async () => {
    const sqli = "' OR '1'='1'; DROP TABLE articles; --";

    await upsertArticle(
      {
        slug: 'sqli-safe-article',
        title: sqli,
        category: 'academics',
        updatedDate: '2026-12-16',
        body: `Content mentioning ${sqli}`,
        isNew: true,
      },
      'backup-admin',
      TEST_ENV,
    );

    await upsertCalendarEvent(
      {
        id: 'sqli-evt-1',
        month: '2026-08',
        monthLabel: 'August 2026',
        dateText: '12',
        title: sqli,
        category: 'undergraduate',
        subjectToPresidentialChange: false,
      },
      'backup-admin',
      TEST_ENV,
    );

    expect(await resolveAdminRole(sqli, TEST_ENV)).toBeNull();
    const overview = await getAdminOverview(TEST_ENV);
    expect(overview.counts.articles).toBeGreaterThanOrEqual(1);
    expect(overview.counts.events).toBeGreaterThanOrEqual(1);

    await deleteArticle('sqli-safe-article', 'backup-admin', TEST_ENV);
  });

  test('escapes raw HTML and script tags in Ask answer rendering', () => {
    const parsed = parseCitedAnswer(
      'Check <script>alert(1)</script> and <img src=x onerror=alert(2)> [1]',
      [
        {
          n: 1,
          slug: 'guide',
          title: 'Guide',
          url: '/articles/guide',
          categoryLabel: 'Academics',
          updatedDate: '2026-12-16',
          excerpt: 'Guide excerpt',
          text: 'Guide text',
        },
      ],
    );
    const rendered = renderAskAnswerHtml(parsed.segments);
    expect(rendered).not.toContain('<script>');
    expect(rendered).not.toContain('<img ');
    expect(rendered).toContain('&lt;script&gt;');
  });

  test('escapes raw HTML and blocks unsafe link schemes in compiled article Markdown', () => {
    const compiled = compileArticle(
      'xss-check',
      {
        title: 'XSS Check',
        category: 'academics',
        subcategory: 'General',
        updatedDate: '2026-12-16',
        sources: [{ label: 'BulSU', url: 'https://bulsu.edu.ph' }],
      },
      'Hello <script>alert(1)</script> and [click](javascript:alert(2)) and [safe](https://bulsu.edu.ph).',
    );
    expect(compiled.html).not.toContain('<script>');
    expect(compiled.html).toContain('&lt;script&gt;');
    expect(compiled.html).not.toContain('javascript:');
    expect(compiled.html).toContain('<a href="https://bulsu.edu.ph">safe</a>');
  });

  test('rejects SESSION_SECRET values shorter than 32 characters', async () => {
    expect(isValidSessionSecret('short-secret')).toBe(false);
    expect(isValidSessionSecret('   short   ')).toBe(false);
    expect(isValidSessionSecret(TEST_SECRET)).toBe(true);

    await expect(
      createSessionToken({ githubLogin: 'admin1', role: 'admin' }, 'too-short'),
    ).rejects.toThrow();

    const valid = await createSessionToken({ githubLogin: 'admin1', role: 'admin' }, TEST_SECRET);
    expect(await verifySessionToken(valid, 'too-short')).toBeNull();
  });

  test('enforces sliding-window rate limits and resets after the window expires', () => {
    resetRateLimits();
    const key = 'ask:203.0.113.10';

    expect(checkRateLimit(key, 2, 60_000, 1_000)).toEqual({
      allowed: true,
      remaining: 1,
      retryAfterSeconds: 0,
    });
    expect(checkRateLimit(key, 2, 60_000, 2_000)).toEqual({
      allowed: true,
      remaining: 0,
      retryAfterSeconds: 0,
    });

    const blocked = checkRateLimit(key, 2, 60_000, 3_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBe(58);

    expect(checkRateLimit(key, 2, 60_000, 62_000).allowed).toBe(true);
  });
});
