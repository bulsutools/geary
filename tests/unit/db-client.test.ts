import { describe, expect, test } from 'bun:test';
import { getDb } from '../../src/lib/server/db';

describe('getDb client lifecycle (Cloudflare Workers Error 1101 regression)', () => {
  test('returns fresh DB instances for remote libsql/https URLs across calls', async () => {
    const env = {
      TURSO_DATABASE_URL: 'libsql://example-geary.turso.io',
      TURSO_AUTH_TOKEN: 'test-token',
    };
    const db1 = await getDb(env);
    const db2 = await getDb(env);
    expect(db1).not.toBe(db2);
  });

  test('continues caching local :memory: SQLite clients across calls', async () => {
    const env = { TURSO_DATABASE_URL: ':memory:' };
    const db1 = await getDb(env);
    const db2 = await getDb(env);
    expect(db1).toBe(db2);
  });
});
