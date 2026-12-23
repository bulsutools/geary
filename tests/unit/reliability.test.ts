import { describe, expect, test } from 'bun:test';
import { apiError } from '#lib/server/api';
import { LONG_CACHE_HEADERS, CACHE_HEADERS } from '#lib/server/cache';
import { invalidatePublicCaches } from '#lib/server/cache-purge';
import { getDb } from '#lib/server/db';
import {
  loadPublicRelationshipsByPrefix,
  loadPublicRelationshipsForEntities,
  publicDirectoryRelationships,
} from '#lib/server/directories/public-relations';
import { loadArticleSitemapEntries } from '#lib/server/repositories/articles';
import {
  loadDirectorySitemapEntries,
  loadDirectorySummariesFromDb,
} from '#lib/server/repositories/directories';
import { loadDocumentSitemapEntries } from '#lib/server/repositories/documents';

describe('Reliability & availability guardrails', () => {
  test('apiError(503) returns retry-after and no-store headers', async () => {
    const res = apiError('Service unavailable', 503);
    expect(res.status).toBe(503);
    expect(res.headers.get('retry-after')).toBe('30');
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(await res.json()).toEqual({
      type: 'about:blank',
      title: 'Service Unavailable',
      status: 503,
      detail: 'Service unavailable',
      error: 'Service unavailable',
    });
  });

  test('cache headers expose explicit CDN-Cache-Control', () => {
    expect(CACHE_HEADERS['cdn-cache-control']).toContain('s-maxage=');
    expect(LONG_CACHE_HEADERS['cdn-cache-control']).toContain('s-maxage=21600');
  });

  test('invalidatePublicCaches uses targeted file purge and logs non-OK responses', async () => {
    const originalFetch = globalThis.fetch;
    const originalError = console.error;
    const calls: Array<{ url: string; body: unknown; hasSignal: boolean }> = [];
    const logged: string[] = [];

    globalThis.fetch = (async (input, init) => {
      calls.push({
        url: String(input),
        body: JSON.parse(String(init?.body ?? '{}')),
        hasSignal: Boolean(init?.signal),
      });
      return new Response('forbidden', { status: 403 });
    }) as typeof fetch;
    console.error = (...args: unknown[]) => {
      logged.push(args.map(String).join(' '));
    };

    try {
      await invalidatePublicCaches(
        { CLOUDFLARE_ZONE_ID: 'zone-test', CLOUDFLARE_API_TOKEN: 'token-test' },
        { urls: ['/guides/test', '/sitemap.xml'] },
      );
    } finally {
      globalThis.fetch = originalFetch;
      console.error = originalError;
    }

    expect(calls).toHaveLength(1);
    expect(calls[0]?.hasSignal).toBe(true);
    expect(calls[0]?.body).toEqual({
      files: ['https://geary.bulsu.tools/guides/test', 'https://geary.bulsu.tools/sitemap.xml'],
    });
    expect(logged.length).toBeGreaterThan(0);
    expect(logged[0]).toContain('"scope":"cache-purge"');
    expect(logged[0]).toContain('"status":403');
  });

  test('sitemap entry loaders return lightweight slug/updatedDate rows', async () => {
    const db = await getDb();
    const [articles, docs, dirs] = await Promise.all([
      loadArticleSitemapEntries(undefined, db),
      loadDocumentSitemapEntries(undefined, db),
      loadDirectorySitemapEntries(undefined, db),
    ]);
    expect(Array.isArray(articles)).toBe(true);
    expect(Array.isArray(docs)).toBe(true);
    expect(Array.isArray(dirs)).toBe(true);
    if (articles[0]) {
      expect(Object.keys(articles[0]).sort()).toEqual(['slug', 'updatedDate']);
    }
    if (docs[0]) {
      expect(Object.keys(docs[0]).sort()).toEqual(['slug', 'updatedDate']);
    }
    if (dirs[0]) {
      expect(Object.keys(dirs[0]).sort()).toEqual(['slug', 'updatedDate']);
    }
  });

  test('loadDirectorySummariesFromDb returns counts without hydrating records', async () => {
    const db = await getDb();
    const summaries = await loadDirectorySummariesFromDb(undefined, db);
    expect(summaries.length).toBeGreaterThan(0);
    for (const s of summaries) {
      expect(typeof s.slug).toBe('string');
      expect(typeof s.recordCount).toBe('number');
      expect(s.updatedDate instanceof Date).toBe(true);
    }
  });

  test('scoped relationship lookup matches full relationship map', async () => {
    const db = await getDb();
    const full = await publicDirectoryRelationships(undefined, db);
    const sampleKeys = Object.keys(full).slice(0, 5);
    if (sampleKeys.length === 0) return;
    const scoped = await loadPublicRelationshipsForEntities(sampleKeys, undefined, db);
    for (const key of sampleKeys) {
      expect(scoped[key]).toEqual(full[key]);
    }
  });

  test('prefix relationship lookup matches full relationship map for event: and location:', async () => {
    const db = await getDb();
    const full = await publicDirectoryRelationships(undefined, db);
    for (const prefix of ['event:', 'location:']) {
      const prefixed = await loadPublicRelationshipsByPrefix(prefix, undefined, db);
      const expectedKeys = Object.keys(full).filter((k) => k.startsWith(prefix)).sort();
      expect(Object.keys(prefixed).sort()).toEqual(expectedKeys);
      for (const key of expectedKeys) {
        const sortByHref = (items: typeof prefixed[string]) =>
          [...(items ?? [])].sort((a, b) => a.href.localeCompare(b.href));
        expect(sortByHref(prefixed[key])).toEqual(sortByHref(full[key]));
      }
    }
  });
});
