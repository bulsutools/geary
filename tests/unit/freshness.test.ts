/// <reference types="bun" />
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { unlinkSync } from 'node:fs';
import { resolve } from 'node:path';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { getArticleFreshness, hasTimeSensitiveClaims } from '../../src/lib/freshness';
import { getDb } from '../../src/lib/server/db';
import { editorUsers } from '../../src/lib/server/db/schema';
import { loadArticleBySlug } from '../../src/lib/server/repositories/articles';
import {
  deleteArticle,
  getArticleVerifierName,
  resolveArticleVerification,
  updateAccountProfile,
  upsertArticle,
  verifyArticleToday,
} from '../../src/lib/server/repositories/admin';

const TEST_DB_PATH = resolve(import.meta.dir, '.tmp-freshness.db');
const TEST_ENV = { TURSO_DATABASE_URL: `file:${TEST_DB_PATH}` };

describe('Article freshness indicator and admin verification', () => {
  const now = new Date('2026-12-16T00:00:00.000Z');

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

  test('detects time-sensitive fee, deadline, and AY claims', () => {
    expect(hasTimeSensitiveClaims('Tuition is ₱1,500 per unit.')).toBe(true);
    expect(hasTimeSensitiveClaims('Application deadline is October 15.')).toBe(true);
    expect(hasTimeSensitiveClaims('Effective as of AY 2026-2027.')).toBe(true);
    expect(hasTimeSensitiveClaims('The main gate is along MacArthur Highway.')).toBe(false);
  });

  test('evaluates current, aging, stale thresholds and 0-100% freshness score', () => {
    // Same day -> 100%
    const sameDay = getArticleFreshness(
      { updatedDate: '2026-12-16', category: 'enrollment', body: 'Steps' },
      now,
    );
    expect(sameDay.status).toBe('current');
    expect(sameDay.score).toBe(100);

    // Time-sensitive category: 90d current (50%), 180d aging, >180d stale (0%)
    const currentRes = getArticleFreshness(
      { updatedDate: '2026-10-15', category: 'enrollment', body: 'Steps' },
      now,
    );
    expect(currentRes.status).toBe('current');
    expect(currentRes.score).toBeGreaterThan(50);

    const agingRes = getArticleFreshness(
      { updatedDate: '2026-08-01', category: 'enrollment', body: 'Steps' },
      now,
    );
    expect(agingRes.status).toBe('aging');
    expect(agingRes.score).toBeGreaterThan(0);
    expect(agingRes.score).toBeLessThan(50);

    const staleRes = getArticleFreshness(
      { updatedDate: '2026-01-01', category: 'scholarships', body: 'Steps' },
      now,
    );
    expect(staleRes.status).toBe('stale');
    expect(staleRes.score).toBe(0);

    // Evergreen category without fee/deadline claims uses 180d / 365d
    expect(
      getArticleFreshness(
        { updatedDate: '2026-08-01', category: 'campus', body: 'Building info' },
        now,
      ).status,
    ).toBe('current');

    // Evergreen category WITH fee claim tightens to 90d / 180d
    expect(
      getArticleFreshness(
        { updatedDate: '2026-08-01', category: 'campus', body: 'ID replacement fee is ₱150.' },
        now,
      ).status,
    ).toBe('aging');

    // Explicit freshnessMode overrides auto detection
    expect(
      getArticleFreshness(
        { updatedDate: '2026-08-01', category: 'campus', body: 'ID fee ₱150.', freshnessMode: 'evergreen' },
        now,
      ).status,
    ).toBe('current');
    expect(
      getArticleFreshness(
        { updatedDate: '2026-08-01', category: 'campus', body: 'Building info', freshnessMode: 'time-sensitive' },
        now,
      ).status,
    ).toBe('aging');
  });

  test('verifyArticleToday bumps updatedDate in Turso without modifying prose', async () => {
    await upsertArticle(
      {
        slug: 'freshness-verify-test',
        title: 'Freshness Verify Test',
        category: 'enrollment',
        updatedDate: '2025-01-01',
        body: 'Original content.',
        isNew: true,
      },
      'admin-tester',
      TEST_ENV,
    );

    const before = await loadArticleBySlug('freshness-verify-test', TEST_ENV);
    expect(before?.data.updatedDate.toISOString().slice(0, 10)).toBe('2025-01-01');

    await verifyArticleToday('freshness-verify-test', 'admin-tester', TEST_ENV);
    const after = await loadArticleBySlug('freshness-verify-test', TEST_ENV);
    expect(after?.body).toBe('Original content.');
    expect(after?.data.updatedDate.toISOString().slice(0, 10)).toBe(
      new Date().toISOString().slice(0, 10),
    );

    await deleteArticle('freshness-verify-test', 'admin-tester', TEST_ENV);
  });

  test('article verification uses the actor’s public name, survives edits, and can be removed', async () => {
    const actor = { githubLogin: 'verification-admin', role: 'admin' as const };
    const editor = { githubLogin: 'private@example.com', role: 'editor' as const };
    expect(await getArticleVerifierName(actor, TEST_ENV)).toBe('@verification-admin');
    expect(await getArticleVerifierName(editor, TEST_ENV)).toBeNull();
    await expect(resolveArticleVerification('verify', editor, TEST_ENV)).rejects.toThrow('Account settings');
    const db = await getDb(TEST_ENV);
    await db.insert(editorUsers).values({ id: 'verify-editor', email: editor.githubLogin, passwordHash: 'test', invitedBy: 'verification-admin', createdAt: new Date().toISOString() });
    await updateAccountProfile(editor, { firstName: 'Alex', lastName: 'Reyes', position: '' }, TEST_ENV);
    expect(await resolveArticleVerification('verify', editor, TEST_ENV)).toBe('Alex Reyes');
    await expect(resolveArticleVerification('invalid', actor, TEST_ENV)).rejects.toThrow('Invalid verification action');
    await updateAccountProfile(actor, { firstName: 'Darl', lastName: 'Floresca', position: '' }, TEST_ENV);
    const verifiedBy = await resolveArticleVerification('verify', actor, TEST_ENV);
    expect(verifiedBy).toBe('Darl Floresca');
    const article = { slug: 'verification-test', title: 'Verification Test', category: 'enrollment', updatedDate: '2026-01-01', body: 'Original content.' };
    await upsertArticle({ ...article, isNew: true, verifiedBy }, actor.githubLogin, TEST_ENV);
    expect((await loadArticleBySlug(article.slug, TEST_ENV))?.verifiedBy).toBe('Darl Floresca');
    await verifyArticleToday(article.slug, actor.githubLogin, TEST_ENV);
    expect((await loadArticleBySlug(article.slug, TEST_ENV))?.verifiedBy).toBe('Darl Floresca');
    await upsertArticle({ ...article, body: 'Revised content.' }, actor.githubLogin, TEST_ENV);
    expect((await loadArticleBySlug(article.slug, TEST_ENV))?.verifiedBy).toBe('Darl Floresca');
    await upsertArticle({ ...article, verifiedBy: await resolveArticleVerification('remove', actor, TEST_ENV) }, actor.githubLogin, TEST_ENV);
    expect((await loadArticleBySlug(article.slug, TEST_ENV))?.verifiedBy).toBeUndefined();
    await deleteArticle(article.slug, actor.githubLogin, TEST_ENV);
  });

});
