/// <reference types="bun" />
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { unlinkSync } from 'node:fs';
import { resolve } from 'node:path';
import { migrate } from 'drizzle-orm/libsql/migrator';
import {
  calculateFreshness,
  classifyFreshnessScore,
  defaultVolatilityForGuide,
  hasTimeSensitiveClaims,
  publicVerificationChip,
} from '../../src/lib/freshness';
import { publicResourceMeta } from '../../src/lib/public-reliability';
import { filterHealthQueue, loadResourceHealth, maintenancePriority } from '../../src/lib/server/resource-health';
import { getDb } from '../../src/lib/server/db';
import { articles, editorUsers } from '../../src/lib/server/db/schema';
import { loadArticleBySlug } from '../../src/lib/server/repositories/articles';
import {
  configureResourceReview,
  deleteArticle,
  getArticleVerifierName,
  listOpenFlags,
  listVerificationHistory,
  openReviewFlag,
  resolveArticleVerification,
  resolveReviewFlag,
  updateAccountProfile,
  upsertArticle,
  verifyArticleToday,
  verifyResource,
} from '../../src/lib/server/repositories/admin';
import { eq } from 'drizzle-orm';

const TEST_DB_PATH = resolve(import.meta.dir, '.tmp-freshness.db');
const TEST_ENV = { TURSO_DATABASE_URL: `file:${TEST_DB_PATH}` };

describe('Resource freshness and verification', () => {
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

  test('scores verification age with the linear review-interval model', () => {
    const verified = calculateFreshness(
      { lastVerifiedAt: '2026-12-16T00:00:00.000Z', volatility: 'moderate' },
      { now },
    );
    expect(verified.freshnessScore).toBe(100);
    expect(verified.classification).toBe('fresh');

    const due = calculateFreshness(
      { lastVerifiedAt: '2026-09-17T00:00:00.000Z', volatility: 'moderate' },
      { now },
    );
    expect(due.freshnessScore).toBe(50);
    expect(due.classification).toBe('review-required');

    const critical = calculateFreshness(
      { lastVerifiedAt: '2026-06-19T00:00:00.000Z', volatility: 'moderate' },
      { now },
    );
    expect(critical.freshnessScore).toBe(0);
    expect(critical.classification).toBe('critical');

    expect(classifyFreshnessScore(75)).toBe('upcoming');
    expect(classifyFreshnessScore(50)).toBe('review-required');
    expect(classifyFreshnessScore(25)).toBe('high-priority');
    expect(classifyFreshnessScore(0)).toBe('critical');
  });

  test('leaves unverified and static resources without a numeric score', () => {
    expect(calculateFreshness({}, { now }).freshnessScore).toBeNull();
    expect(calculateFreshness({}, { now }).classification).toBe('unverified');
    const custom = calculateFreshness(
      { lastVerifiedAt: '2026-12-01T00:00:00.000Z', reviewIntervalDays: 10, volatility: 'low' },
      { now },
    );
    expect(custom.reviewIntervalDays).toBe(10);
    expect(custom.freshnessScore).toBe(25);
    const stat = calculateFreshness(
      { lastVerifiedAt: '2020-01-01T00:00:00.000Z', volatility: 'static' },
      { now },
    );
    expect(stat.freshnessScore).toBeNull();
    expect(stat.classification).toBe('static');
    expect(stat.staticExempt).toBe(true);
  });

  test('keeps confirmed reliability states separate from time-based freshness', () => {
    const outdated = calculateFreshness(
      { lastVerifiedAt: now.toISOString(), volatility: 'low', verificationStatus: 'outdated' },
      { now },
    );
    expect(outdated.freshnessScore).toBe(100);
    expect(outdated.reviewStatus).toBe('outdated');
    const expired = calculateFreshness(
      { lastVerifiedAt: now.toISOString(), volatility: 'high', validUntil: '2026-12-01' },
      { now },
    );
    expect(expired.reviewStatus).toBe('expired');
    expect(publicVerificationChip({
      reviewStatus: 'fresh',
      verificationStatus: 'verified',
      hasRecordedVerification: true,
      verifiedBy: 'A. Santos',
    })).toEqual({ kind: 'verified', label: 'Verified by A. Santos' });
    expect(publicVerificationChip({
      reviewStatus: 'unverified',
      verificationStatus: 'unverified',
      hasRecordedVerification: false,
    })).toEqual({ kind: 'pending', label: 'Verification pending' });
    expect(publicVerificationChip({
      reviewStatus: 'outdated',
      verificationStatus: 'outdated',
      hasRecordedVerification: true,
      verifiedBy: 'A. Santos',
    })).toEqual({ kind: 'outdated', label: 'Confirmed outdated' });
    expect(defaultVolatilityForGuide({ category: 'enrollment' })).toBe('moderate');
    expect(publicResourceMeta({ verifiedBy: 'Legacy name' }, { type: 'guide', category: 'campus-life' })).toEqual({
      lastVerifiedAt: null,
      verifiedBy: null,
      chip: { kind: 'pending', label: 'Verification pending' },
    });
    expect(classifyFreshnessScore(76)).toBe('fresh');
    expect(classifyFreshnessScore(75.1)).toBe('fresh');
  });

  test('verifyArticleToday records verification without changing content or updatedDate', async () => {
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
    expect(before?.lastVerifiedAt).toBeNull();

    await verifyArticleToday('freshness-verify-test', 'admin-tester', TEST_ENV);
    const after = await loadArticleBySlug('freshness-verify-test', TEST_ENV);
    expect(after?.body).toBe('Original content.');
    expect(after?.data.updatedDate.toISOString().slice(0, 10)).toBe('2025-01-01');
    expect(after?.lastVerifiedAt).toBeTruthy();
    expect((await listVerificationHistory('guide', 'freshness-verify-test', TEST_ENV)).length).toBe(1);

    await upsertArticle(
      {
        slug: 'freshness-verify-test',
        title: 'Freshness Verify Test',
        category: 'enrollment',
        updatedDate: '2026-12-16',
        verifiedBy: 'Admin Tester',
        body: 'Edited content.',
      },
      'admin-tester',
      TEST_ENV,
    );
    const edited = await loadArticleBySlug('freshness-verify-test', TEST_ENV);
    expect(edited?.lastVerifiedAt).toBe(after?.lastVerifiedAt);
    expect(edited?.body).toBe('Edited content.');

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

  test('flags stay independent of freshness and queue priority prefers confirmed problems', async () => {
    await upsertArticle(
      {
        slug: 'flag-test',
        title: 'Flag Test',
        category: 'campus-life',
        updatedDate: '2026-12-16',
        body: 'Campus note.',
        isNew: true,
      },
      'admin-tester',
      TEST_ENV,
    );
    await verifyResource('guide', 'flag-test', 'admin-tester', TEST_ENV);
    const flagId = await openReviewFlag('guide', 'flag-test', 'reported-inaccuracy', 'Reader report', 'admin-tester', TEST_ENV);
    expect((await listOpenFlags('guide', 'flag-test', TEST_ENV)).map((flag) => flag.id)).toContain(flagId);
    const fresh = calculateFreshness({ lastVerifiedAt: new Date().toISOString(), volatility: 'low' });
    expect(fresh.classification).toBe('fresh');
    await configureResourceReview('guide', 'flag-test', 'admin-tester', { verificationStatus: 'outdated' }, TEST_ENV);
    const db = await getDb(TEST_ENV);
    const [row] = await db.select().from(articles).where(eq(articles.slug, 'flag-test')).limit(1);
    expect(row?.verificationStatus).toBe('outdated');
    await resolveReviewFlag(flagId, 'admin-tester', TEST_ENV);
    expect(await listOpenFlags('guide', 'flag-test', TEST_ENV)).toEqual([]);

    expect(maintenancePriority({
      reviewStatus: 'outdated',
      verificationStatus: 'outdated',
      impact: 3,
      openFlags: 0,
      daysOverdue: 0,
      freshnessScore: 100,
    })).toBeGreaterThan(maintenancePriority({
      reviewStatus: 'critical',
      verificationStatus: 'verified',
      impact: 1,
      openFlags: 0,
      daysOverdue: 200,
      freshnessScore: 0,
    }));

    const health = await loadResourceHealth(TEST_ENV);
    expect(health.total).toBeGreaterThan(0);
    expect(health.outdated).toBeGreaterThan(0);
    expect(health.queue.every((item) => item.freshnessScore == null || item.freshnessScore >= 0)).toBe(true);
    const scored = health.queue.filter((item) => item.freshnessScore != null && !item.staticExempt);
    if (health.average != null) {
      expect(health.scored).toBe(scored.length);
      expect(health.average).toBeCloseTo(scored.reduce((sum, item) => sum + (item.freshnessScore ?? 0), 0) / scored.length);
    }
    expect(health.unverified).toBe(health.queue.filter((item) => item.classification === 'unverified').length);
    const filtered = filterHealthQueue(health.queue, { status: 'outdated', query: 'flag' });
    expect(filtered.rows.some((item) => item.id === 'flag-test')).toBe(true);
    const byTitle = filterHealthQueue(health.queue, { sort: 'title', pageSize: 5 });
    expect(byTitle.rows.map((item) => item.title)).toEqual(byTitle.rows.map((item) => item.title).sort((a, b) => a.localeCompare(b)));
    await deleteArticle('flag-test', 'admin-tester', TEST_ENV);
  });

  test('keeps verification independent across resource types and leaves migrated records unscored without a date', async () => {
    await upsertArticle(
      {
        slug: 'cross-feature-guide',
        title: 'Cross Feature Guide',
        category: 'campus-life',
        updatedDate: '2024-01-01',
        body: 'Campus note.',
        isNew: true,
      },
      'admin-tester',
      TEST_ENV,
    );
    const before = await loadArticleBySlug('cross-feature-guide', TEST_ENV);
    expect(before?.lastVerifiedAt).toBeNull();
    expect(calculateFreshness({ lastVerifiedAt: before?.lastVerifiedAt, verifiedBy: before?.verifiedBy }).freshnessScore).toBeNull();

    await upsertArticle(
      {
        slug: 'cross-feature-other',
        title: 'Cross Feature Other',
        category: 'campus-life',
        updatedDate: '2024-01-01',
        body: 'Another note.',
        isNew: true,
      },
      'admin-tester',
      TEST_ENV,
    );
    await verifyResource('guide', 'cross-feature-guide', 'admin-tester', TEST_ENV, { verifiedBy: 'Admin Tester' });
    expect((await loadArticleBySlug('cross-feature-other', TEST_ENV))?.lastVerifiedAt).toBeNull();
    expect((await loadArticleBySlug('cross-feature-guide', TEST_ENV))?.lastVerifiedAt).toBeTruthy();

    await deleteArticle('cross-feature-guide', 'admin-tester', TEST_ENV);
    await deleteArticle('cross-feature-other', 'admin-tester', TEST_ENV);
  });
});
