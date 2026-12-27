import { describe, expect, test } from 'bun:test';
import { apiError } from '#lib/server/api';
import { LONG_CACHE_HEADERS, CACHE_HEADERS } from '#lib/server/cache';
import { clearCachedAskIndex, getCachedAskIndex, invalidatePublicCaches, setCachedAskIndex } from '#lib/server/cache-purge';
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
    expect(CACHE_HEADERS['cdn-cache-control']).toBe('public, s-maxage=60, stale-while-revalidate=300');
    expect(LONG_CACHE_HEADERS['cdn-cache-control']).toContain('s-maxage=21600');
  });

  test('invalidatePublicCaches clears in-memory Ask index without outbound HTTP calls', async () => {
    const originalFetch = globalThis.fetch;
    let fetchCalled = false;
    globalThis.fetch = (async () => {
      fetchCalled = true;
      throw new Error('fetch should not be called');
    }) as unknown as typeof fetch;

    setCachedAskIndex([]);
    expect(getCachedAskIndex()).toEqual([]);

    try {
      await invalidatePublicCaches(undefined, { urls: ['/guides/test', '/sitemap.xml'] });
    } finally {
      globalThis.fetch = originalFetch;
      clearCachedAskIndex();
    }

    expect(fetchCalled).toBe(false);
    expect(getCachedAskIndex()).toBeNull();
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
