/// <reference types="bun" />
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { unlinkSync } from 'node:fs';
import { resolve } from 'node:path';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { parseCitedAnswer, renderAskAnswerHtml } from '../../src/lib/ask';
import {
  createSessionToken,
  parseAllowlistedUsernames,
  resolveAdminRole,
  verifySessionToken,
} from '../../src/lib/server/auth';
import { getDb } from '../../src/lib/server/db';
import {
  deleteAdminUser,
  deleteArticle,
  getAdminOverview,
  listAdminUsers,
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

    await upsertAdminUser('@temp-editor', 'editor', 'rootadmin', TEST_ENV);
    expect(await resolveAdminRole('TEMP-EDITOR', TEST_ENV)).toBe('editor');

    await deleteAdminUser('temp-editor', 'rootadmin', TEST_ENV);
    expect(await resolveAdminRole('temp-editor', TEST_ENV)).toBeNull();
  });

  test('blocks invalid GitHub usernames, self-deletion, and deleting the last DB admin', async () => {
    for (const badHandle of ['', '   ', '../evil', 'alice; DROP TABLE', 'user name', 'a/b']) {
      await expect(upsertAdminUser(badHandle, 'editor', 'rootadmin', TEST_ENV)).rejects.toThrow();
    }

    await upsertAdminUser('sole-admin', 'admin', 'rootadmin', TEST_ENV);

    // Self-deletion blocked (even with @ or mixed case)
    await expect(deleteAdminUser('@Sole-Admin', 'sole-admin', TEST_ENV)).rejects.toThrow(
      /cannot remove your own account/i,
    );

    // Deleting the last remaining admin blocked
    await expect(deleteAdminUser('sole-admin', 'rootadmin', TEST_ENV)).rejects.toThrow(
      /last remaining admin/i,
    );

    // Adding a second admin allows removing the first
    await upsertAdminUser('backup-admin', 'admin', 'sole-admin', TEST_ENV);
    await deleteAdminUser('sole-admin', 'backup-admin', TEST_ENV);
    const remaining = await listAdminUsers(TEST_ENV);
    expect(remaining.map((u) => u.githubLogin)).toEqual(['backup-admin']);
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
});
