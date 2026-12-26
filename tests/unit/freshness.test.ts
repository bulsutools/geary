import { afterAll, describe, expect, test } from 'bun:test';
import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { evaluateFreshness, addDaysIso } from '../../src/lib/freshness';
import * as schema from '../../src/lib/server/db/schema';
import {
  loadNeedsReviewCount,
  loadReviewStateForEntity,
  markEntityVerified,
} from '../../src/lib/server/repositories/freshness';

const tempDir = mkdtempSync(join(tmpdir(), 'geary-freshness-'));
const dbPath = join(tempDir, 'test.db');

afterAll(() => {
  rmSync(tempDir, { recursive: true, force: true });
});

describe('Freshness evaluation & review_state repository', () => {
  test('addDaysIso adds UTC calendar days accurately', () => {
    expect(addDaysIso('2026-01-01', 120)).toBe('2026-05-01');
    expect(addDaysIso('invalid', 10)).toBeNull();
  });

  test('evaluateFreshness separates verified, unverified, due, and public stale states', () => {
    const fresh = evaluateFreshness({
      verifiedAt: '2026-12-01',
      updatedDate: '2025-01-01',
      domain: 'guide',
      today: '2026-12-26',
    });
    expect(fresh.status).toBe('verified');
    expect(fresh.needsReview).toBe(false);
    expect(fresh.isStalePublic).toBe(false);
    expect(fresh.referenceDate).toBe('2026-12-01');

    const unverifiedRecent = evaluateFreshness({
      updatedDate: '2026-11-01',
      domain: 'document',
      today: '2026-12-26',
    });
    expect(unverifiedRecent.status).toBe('unverified');
    expect(unverifiedRecent.needsReview).toBe(false);
    expect(unverifiedRecent.isStalePublic).toBe(false);

    const dueDoc = evaluateFreshness({
      verifiedAt: '2026-01-01',
      updatedDate: '2026-01-01',
      domain: 'document',
      today: '2026-12-26',
    });
    expect(dueDoc.status).toBe('due');
    expect(dueDoc.needsReview).toBe(true);
    expect(dueDoc.isStalePublic).toBe(false);

    const stalePublic = evaluateFreshness({
      verifiedAt: null,
      updatedDate: '2025-06-01',
      domain: 'guide',
      today: '2026-12-26',
    });
    expect(stalePublic.status).toBe('due');
    expect(stalePublic.needsReview).toBe(true);
    expect(stalePublic.isStalePublic).toBe(true);
  });

  test('markEntityVerified persists review_state, logs audit entry, and updates needs-review count', async () => {
    const client = createClient({ url: `file:${dbPath}` });
    const db = drizzle(client, { schema });
    await client.execute(`
      CREATE TABLE directory_entities (
        id text PRIMARY KEY NOT NULL,
        kind text NOT NULL,
        record_id text NOT NULL,
        collection_slug text,
        created_at text DEFAULT CURRENT_TIMESTAMP NOT NULL
      );
    `);
    await client.execute(`
      CREATE TABLE articles (
        slug text PRIMARY KEY NOT NULL,
        updated_date text NOT NULL
      );
    `);
    await client.execute(`
      CREATE TABLE documents (
        slug text PRIMARY KEY NOT NULL,
        updated_date text NOT NULL
      );
    `);
    await client.execute(`
      CREATE TABLE admin_audit_logs (
        id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        actor_login text NOT NULL,
        action text NOT NULL,
        entity_type text NOT NULL,
        entity_id text NOT NULL,
        summary text NOT NULL,
        created_at text NOT NULL
      );
    `);
    await client.execute(`
      CREATE TABLE review_state (
        entity_id text PRIMARY KEY NOT NULL,
        verified_at text,
        review_interval_days integer DEFAULT 365 NOT NULL,
        review_note text DEFAULT '' NOT NULL,
        updated_by text,
        updated_at text DEFAULT CURRENT_TIMESTAMP NOT NULL,
        FOREIGN KEY (entity_id) REFERENCES directory_entities(id) ON DELETE CASCADE,
        CONSTRAINT review_interval_positive CHECK(review_interval_days > 0)
      );
    `);
    await client.execute(`INSERT INTO directory_entities (id, kind, record_id) VALUES ('guide:old-guide', 'guide', 'old-guide')`);
    await client.execute(`INSERT INTO articles (slug, updated_date) VALUES ('old-guide', '2024-01-01')`);

    const envDb = db as unknown as Parameters<typeof markEntityVerified>[0]['existingDb'];
    expect(await loadNeedsReviewCount(undefined, envDb)).toBe(1);

    const saved = await markEntityVerified({
      entityId: 'guide:old-guide',
      actor: 'tester',
      domain: 'guide',
      note: 'Checked against handbook',
      existingDb: envDb,
    });
    expect(saved.verifiedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(await loadNeedsReviewCount(undefined, envDb)).toBe(0);

    const loaded = await loadReviewStateForEntity('guide:old-guide', undefined, envDb);
    expect(loaded?.reviewNote).toBe('Checked against handbook');
    expect(loaded?.updatedBy).toBe('tester');

    const logs = await client.execute(`SELECT action, actor_login, entity_id FROM admin_audit_logs`);
    expect(logs.rows).toHaveLength(1);
    expect(logs.rows[0]?.action).toBe('verify');
    client.close();
  });
});
