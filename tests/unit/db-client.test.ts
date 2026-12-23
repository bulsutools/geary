import { describe, expect, test } from 'bun:test';
import { createTimeoutFetch, getDb } from '../../src/lib/server/db';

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

  test('createTimeoutFetch aborts hanging remote requests after timeout', async () => {
    const slowFetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      return await new Promise<Response>((_, reject) => {
        init?.signal?.addEventListener('abort', () => reject(init.signal?.reason ?? new Error('aborted')));
      });
    }) as typeof fetch;

    const wrapped = createTimeoutFetch(25, slowFetch);
    await expect(wrapped('https://example-geary.turso.io/v2/pipeline')).rejects.toThrow();
  });

  test('createTimeoutFetch preserves caller-initiated abort signal', async () => {
    const caller = new AbortController();
    let seenSignal: AbortSignal | undefined;
    const mockFetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      seenSignal = init?.signal ?? undefined;
      return await new Promise<Response>((_, reject) => {
        init?.signal?.addEventListener('abort', () => reject(init.signal?.reason ?? new Error('aborted')));
      });
    }) as typeof fetch;

    const wrapped = createTimeoutFetch(5000, mockFetch);
    const pending = wrapped('https://example-geary.turso.io/v2/pipeline', { signal: caller.signal });
    caller.abort(new Error('caller-cancelled'));
    await expect(pending).rejects.toThrow('caller-cancelled');
    expect(seenSignal?.aborted).toBe(true);
  });
});
