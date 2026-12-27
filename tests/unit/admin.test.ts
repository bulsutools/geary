/// <reference types="bun" />
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { unlinkSync } from 'node:fs';
import { resolve } from 'node:path';
import { migrate } from 'drizzle-orm/libsql/migrator';
import {
  createSessionToken,
  parseAllowlistedUsernames,
  resolveAdminRole,
  verifySessionToken,
} from '../../src/lib/server/auth';
import { getDb } from '../../src/lib/server/db';
import { loadMapDataset } from '../../src/lib/server/repositories/map';
import { acreIndexState, adminAuditLogs } from '../../src/lib/server/db/schema';
import { eq } from 'drizzle-orm';
import {
  deleteAdminUser,
  deleteArticle,
  deleteCalendarEvent,
  getAccountProfile,
  getAdminOverview,
  listAdminUsers,
  updateAccountProfile,
  updateMapBuildings,
  upsertAdminUser,
  upsertArticle,
  upsertCalendarEvent,
} from '../../src/lib/server/repositories/admin';

const TEST_DB_PATH = resolve(import.meta.dir, '.tmp-admin.db');
const TEST_ENV = { TURSO_DATABASE_URL: `file:${TEST_DB_PATH}` };

describe('Admin auth, roles, and CRUD repositories', () => {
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

  test('saves a fully non-interactive Bustos campus without reindexing unchanged summaries', async () => {
    const db = await getDb(TEST_ENV);
    const { buildings } = await loadMapDataset(TEST_ENV, db, 'bustos');
    expect(buildings.length).toBeGreaterThan(1);
    const updates = buildings.map((building) => ({
      ...building, interactive: false, floors: building.floors ?? null,
      centerX: building.center.x, centerY: building.center.y,
    }));
    const before = await db.select().from(acreIndexState);
    await updateMapBuildings(updates, 'map-editor', TEST_ENV, 'bustos');
    expect((await loadMapDataset(TEST_ENV, db, 'bustos')).buildings)
      .toEqual(buildings.map((building) => ({ ...building, interactive: false })));
    expect(await db.select().from(acreIndexState)).toEqual(before);
    const audits = await db.select().from(adminAuditLogs).where(eq(adminAuditLogs.actorLogin, 'map-editor'));
    expect(audits).toHaveLength(buildings.length);

    const [first] = updates;
    await updateMapBuildings([{ ...first, summary: 'Updated description' }], 'map-editor', TEST_ENV, 'bustos');
    const state = await db.select().from(acreIndexState).where(eq(acreIndexState.entityId, 'building:' + first.id));
    expect(state[0]?.status).toBe('ok');
  });

  test('signs, verifies, and rejects tampered or expired session tokens', async () => {
    const secret = 'test-session-secret-0123456789abcdef';
    const token = await createSessionToken({ githubLogin: 'octocat', role: 'admin' }, secret);
    const verified = await verifySessionToken(token, secret);
    expect(verified?.githubLogin).toBe('octocat');
    expect(verified?.role).toBe('admin');

    expect(await verifySessionToken(`${token}x`, secret)).toBeNull();
    expect(await verifySessionToken(token, 'wrong-secret')).toBeNull();

    const expired = await createSessionToken({ githubLogin: 'octocat', role: 'editor' }, secret, -1000);
    expect(await verifySessionToken(expired, secret)).toBeNull();
  });

  test('resolves bootstrap admins and DB-managed admins', async () => {
    const allowlist = parseAllowlistedUsernames(' Alice , @bob, ');
    expect(allowlist.has('alice')).toBe(true);

    expect(
      await resolveAdminRole('Alice', { ...TEST_ENV, ADMIN_GITHUB_USERNAMES: 'alice' }),
    ).toBe('admin');
    expect(
      await resolveAdminRole('stranger', { ...TEST_ENV, ADMIN_GITHUB_USERNAMES: 'alice' }),
    ).toBeNull();

    await upsertAdminUser('@admin-one', 'alice', TEST_ENV);
    expect(await resolveAdminRole('admin-one', TEST_ENV)).toBe('admin');

    const users = await listAdminUsers(TEST_ENV);
    expect(users.some((u) => u.githubLogin === 'admin-one' && u.role === 'admin')).toBe(true);

    await upsertAdminUser('@admin-two', 'alice', TEST_ENV);
    await deleteAdminUser('admin-one', 'alice', TEST_ENV);
    expect(await resolveAdminRole('admin-one', TEST_ENV)).toBeNull();
  });

  test('performs article & calendar CRUD and records audit logs', async () => {
    const created = await upsertArticle(
      {
        slug: 'test-admin-article',
        title: 'Test Admin Article',
        category: 'Academics',
        updatedDate: '2026-12-16',
        body: '## Overview\n\nHello from admin.',
        isNew: true,
      },
      'alice',
      TEST_ENV,
    );
    expect(created.slug).toBe('test-admin-article');
    expect(created.html).toContain('<h2 id="overview">Overview</h2>');

    await upsertCalendarEvent(
      {
        id: 'test-evt-1',
        month: '2026-08',
        monthLabel: 'August 2026',
        dateText: '10',
        title: 'Orientation Day',
        category: 'undergraduate',
        subjectToPresidentialChange: false,
      },
      'alice',
      TEST_ENV,
    );

    const overview = await getAdminOverview(TEST_ENV);
    expect(overview.counts.articles).toBe(1);
    expect(overview.counts.events).toBe(1);
    expect(overview.logs.length).toBeGreaterThanOrEqual(2);

    await deleteCalendarEvent('test-evt-1', 'alice', TEST_ENV);
    await deleteArticle('test-admin-article', 'alice', TEST_ENV);
    const afterDelete = await getAdminOverview(TEST_ENV);
    expect(afterDelete.counts.articles).toBe(0);
    expect(afterDelete.counts.events).toBe(0);
  });

  test('reads and updates account profile fields for admin users', async () => {
    const initial = await getAccountProfile({ githubLogin: 'alice', role: 'admin' }, TEST_ENV);
    expect(initial).toEqual({ firstName: '', lastName: '', position: '' });

    await updateAccountProfile(
      { githubLogin: 'alice', role: 'admin' },
      { firstName: 'Darl', lastName: 'Floresca', position: 'Lead Developer' },
      TEST_ENV,
    );

    const updated = await getAccountProfile({ githubLogin: 'alice', role: 'admin' }, TEST_ENV);
    expect(updated).toEqual({
      firstName: 'Darl',
      lastName: 'Floresca',
      position: 'Lead Developer',
    });
  });
});
