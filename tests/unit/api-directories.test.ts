import { describe, expect, test } from 'bun:test';
import { apiCachedJson, checkApiRateLimit } from '../../src/lib/server/api';
import { resetRateLimits } from '../../src/lib/server/rate-limit';
import {
  isDirectoryApiExposed,
  serializeDirectoryDetail,
  type ApiDirectoryDetail,
  type ApiDirectorySchemaResponse,
  type ApiDirectorySummary,
} from '../../src/lib/server/api-directories';
import { loadAllDirectoriesFromDb, loadDirectoryBySlugFromDb } from '../../src/lib/server/repositories/directories';
import { GET as getDirectories, OPTIONS as optionsDirectories } from '../../src/routes/api/v1/directories/+server';
import { GET as getDirectory, OPTIONS as optionsDirectory } from '../../src/routes/api/v1/directories/[slug]/+server';
import { GET as getSchema, OPTIONS as optionsSchema } from '../../src/routes/api/v1/directories/[slug]/schema/+server';
import { GET as getEntries, OPTIONS as optionsEntries } from '../../src/routes/api/v1/directories/[slug]/entries/+server';

function makeEvent<T>(path: string, slug?: string): T {
  return {
    url: new URL(`https://geary.bulsu.tools${path}`),
    params: slug ? { slug } : {},
    platform: undefined,
  } as unknown as T;
}

describe('v1 Directories API (/api/v1/directories*)', () => {
  test('auto-discovers all published directories and excludes apiExposed: false', async () => {
    const res = await getDirectories(makeEvent<Parameters<typeof getDirectories>[0]>('/api/v1/directories'));
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('application/json');
    expect(res.headers.get('access-control-allow-origin')).toBe('*');
    expect(res.headers.get('etag')).toMatch(/^W\/"/);

    const body = (await res.json()) as { directories: ApiDirectorySummary[]; totalCount: number };
    const dbDirs = await loadAllDirectoriesFromDb(undefined, false);
    expect(body.totalCount).toBe(dbDirs.length);
    expect(body.directories.map((d) => d.slug).sort()).toEqual(dbDirs.map((d) => d.slug).sort());

    const optedOut = { ...dbDirs[0]!, apiExposed: false };
    expect(isDirectoryApiExposed(optedOut)).toBe(false);
    expect(isDirectoryApiExposed(dbDirs[0]!)).toBe(true);
  });

  test('schema fields match serialized entries, entryCount matches entries.length, and inactive records are excluded', async () => {
    const res = await getDirectory(makeEvent('/api/v1/directories/bulsu-programs-ay-2027-2028', 'bulsu-programs-ay-2027-2028'));
    expect(res.status).toBe(200);
    const body = (await res.json()) as ApiDirectoryDetail;

    expect(body.entryCount).toBe(body.entries.length);
    expect(body.totalCount).toBe(body.entries.length);
    expect(body.notes).toBeTruthy();

    const fieldKeys = body.schema.fields.map((f) => f.key);
    expect(fieldKeys).toContain('name');
    expect(fieldKeys).toContain('campus');
    expect(fieldKeys).toContain('new');
    for (const key of fieldKeys) {
      expect(body.entries[0]).toHaveProperty(key);
    }

    const filterable = body.schema.fields.filter((f) => f.filterable);
    expect(filterable.length).toBeGreaterThan(0);
    for (const field of filterable) {
      expect(Array.isArray(field.options)).toBe(true);
      expect(field.options!.length).toBeGreaterThan(0);
    }

    // UI/API parity with loadDirectoryBySlugFromDb()
    const dbDir = await loadDirectoryBySlugFromDb('bulsu-programs-ay-2027-2028', undefined, false);
    expect(dbDir).toBeDefined();
    expect(body.totalCount).toBe(dbDir!.records.filter((r) => r.status !== 'inactive').length);

    // Inactive record filtering & no internal/admin-only leakage
    const withInactive = {
      ...dbDir!,
      records: [
        ...dbDir!.records,
        {
          ...dbDir!.records[0]!,
          id: 'draft-hidden-record',
          name: 'Hidden Draft Program',
          status: 'inactive' as const,
        },
      ],
    } as typeof dbDir & NonNullable<typeof dbDir>;
    const serialized = serializeDirectoryDetail(withInactive);
    expect(serialized.entries.some((e) => e.id === 'draft-hidden-record')).toBe(false);
    expect(serialized.entries[0]).not.toHaveProperty('status');
    expect(serialized.entries[0]).not.toHaveProperty('sortOrder');
  });

  test('normalizes contacts into a consistent contact_map across directories', async () => {
    const res = await getDirectory(makeEvent('/api/v1/directories/satellite-campus-offices', 'satellite-campus-offices'));
    expect(res.status).toBe(200);
    const body = (await res.json()) as ApiDirectoryDetail;

    const linksField = body.schema.fields.find((f) => f.key === 'links');
    expect(linksField?.type).toBe('contact_map');

    const contact = body.entries[0]!.links as { email: string | null; phone: string | null; facebook: string | null; website: string | null; other: unknown[] };
    expect(contact).toHaveProperty('email');
    expect(contact).toHaveProperty('phone');
    expect(contact).toHaveProperty('facebook');
    expect(contact).toHaveProperty('website');
    expect(Array.isArray(contact.other)).toBe(true);
  });

  test('supports q, dynamic facets, fields projection, pagination, and split schema/entries routes', async () => {
    const filteredRes = await getEntries(
      makeEvent<Parameters<typeof getEntries>[0]>('/api/v1/directories/bulsu-programs-ay-2027-2028/entries?campus=Malolos&exam=Board&fields=id,name,campus&limit=5&offset=0', 'bulsu-programs-ay-2027-2028'),
    );
    expect(filteredRes.status).toBe(200);
    const filtered = (await filteredRes.json()) as {
      entryCount: number;
      totalCount: number;
      limit: number;
      offset: number;
      entries: Array<Record<string, unknown>>;
    };
    expect(filtered.limit).toBe(5);
    expect(filtered.offset).toBe(0);
    expect(filtered.entryCount).toBeLessThanOrEqual(5);
    expect(filtered.totalCount).toBeGreaterThan(0);
    for (const entry of filtered.entries) {
      expect(Object.keys(entry).sort()).toEqual(['campus', 'id', 'name']);
      expect(entry.campus).toBe('Malolos');
    }

    const schemaRes = await getSchema(makeEvent<Parameters<typeof getSchema>[0]>('/api/v1/directories/student-organizations/schema', 'student-organizations'));
    expect(schemaRes.status).toBe(200);
    const schemaBody = (await schemaRes.json()) as ApiDirectorySchemaResponse;
    expect(schemaBody.slug).toBe('student-organizations');
    expect(schemaBody.schema.fields.length).toBeGreaterThan(0);

    const allDirs = await loadAllDirectoriesFromDb(undefined, false);
    for (const dir of allDirs) {
      const detail = serializeDirectoryDetail(dir);
      expect(detail.schema.fields.some((f) => /^column-[0-9a-f-]{36}$/i.test(f.key))).toBe(false);
    }

    const sgRes = await getDirectory(makeEvent<Parameters<typeof getDirectory>[0]>('/api/v1/directories/student-governments?campus=Malolos', 'student-governments'));
    if (sgRes.status === 200) {
      const sgBody = (await sgRes.json()) as ApiDirectoryDetail;
      const sgKeys = sgBody.schema.fields.map((f) => f.key);
      expect(sgKeys).toContain('campus');
      expect(sgKeys).toContain('college');
      expect(sgBody.entries.every((e) => e.campus === 'Malolos')).toBe(true);
    }
  });

  test('returns 404 for unknown slug and 400 for invalid query parameters', async () => {
    const missing = await getDirectory(makeEvent('/api/v1/directories/does-not-exist', 'does-not-exist'));
    expect(missing.status).toBe(404);
    expect(missing.headers.get('cache-control')).toBe('no-store');
    const missingBody = (await missing.json()) as { status: number; error: string; detail: string };
    expect(missingBody.status).toBe(404);
    expect(missingBody.error).toContain('does-not-exist');

    const badLimit = await getDirectory(makeEvent('/api/v1/directories/student-organizations?limit=9999', 'student-organizations'));
    expect(badLimit.status).toBe(400);

    const badFilter = await getDirectory(makeEvent('/api/v1/directories/student-organizations?unknownParam=foo', 'student-organizations'));
    expect(badFilter.status).toBe(400);

    const badField = await getDirectory(makeEvent('/api/v1/directories/student-organizations?fields=secretField', 'student-organizations'));
    expect(badField.status).toBe(400);

    const longQuery = await getDirectory(makeEvent(`/api/v1/directories/student-organizations?q=${'a'.repeat(101)}`, 'student-organizations'));
    expect(longQuery.status).toBe(400);
  });

  test('supports 304 Not Modified via ETag and returns 429 on excessive requests', () => {
    resetRateLimits();
    const initial = apiCachedJson({ ok: true });
    const etag = initial.headers.get('etag');
    expect(etag).toMatch(/^W\/"/);

    const notModified = apiCachedJson(
      { ok: true },
      new Request('https://geary.bulsu.tools/api/v1/directories', {
        headers: { 'if-none-match': etag! },
      }),
    );
    expect(notModified.status).toBe(304);
    expect(notModified.headers.get('etag')).toBe(etag);

    const req = new Request('https://geary.bulsu.tools/api/v1/directories', {
      headers: { 'cf-connecting-ip': '203.0.113.42' },
    });
    for (let i = 0; i < 120; i++) {
      expect(checkApiRateLimit(req, 'v1')).toBeNull();
    }
    const blocked = checkApiRateLimit(req, 'v1');
    expect(blocked?.status).toBe(429);
    expect(Number(blocked?.headers.get('retry-after'))).toBeGreaterThanOrEqual(1);
    resetRateLimits();
  });

  test('OPTIONS preflight returns 204 with CORS headers on all directory routes', async () => {
    const responses = await Promise.all([
      optionsDirectories({} as Parameters<typeof optionsDirectories>[0]),
      optionsDirectory({} as Parameters<typeof optionsDirectory>[0]),
      optionsSchema({} as Parameters<typeof optionsSchema>[0]),
      optionsEntries({} as Parameters<typeof optionsEntries>[0]),
    ]);
    for (const res of responses) {
      expect(res.status).toBe(204);
      expect(res.headers.get('access-control-allow-origin')).toBe('*');
    }
  });
});
