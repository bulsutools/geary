import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { unlinkSync } from 'node:fs';
import { resolve } from 'node:path';
import { migrate } from 'drizzle-orm/libsql/migrator';
import {
  ALL_DOCUMENTS,
  LEGACY_ARTICLE_TO_DOCUMENT_SLUG,
  loadAllDocuments,
  loadDocumentBySlug,
} from '../../src/content/documents';
import { filterDocuments, formatRequirementsForCopy } from '../../src/lib/documents';
import { getDb } from '../../src/lib/server/db';
import {
  deleteDocument,
  upsertDocument,
  verifyDocumentToday,
} from '../../src/lib/server/repositories/admin';
import { loadDocumentBySlugFromDb } from '../../src/lib/server/repositories/documents';

const TEST_DB_PATH = resolve(import.meta.dir, '.tmp-documents.db');
const TEST_ENV = { TURSO_DATABASE_URL: `file:${TEST_DB_PATH}` };

describe('Documents content model and helpers', () => {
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
  test('loads all 13 migrated documents with unique slugs and valid schemas', () => {
    const docs = loadAllDocuments();
    expect(docs.length).toBe(13);
    expect(ALL_DOCUMENTS.length).toBe(13);
    expect(new Set(docs.map((d) => d.slug)).size).toBe(13);
    expect(LEGACY_ARTICLE_TO_DOCUMENT_SLUG.size).toBe(13);
  });

  test('filterDocuments discovers documents by official name, category, and student aliases', () => {
    const docs = loadAllDocuments();
    const enrollmentMatches = filterDocuments(docs, 'proof of enrollment');
    expect(enrollmentMatches.some((d) => d.slug === 'certifications-not-requiring-clearance')).toBe(
      true,
    );

    const torMatches = filterDocuments(docs, 'tor', 'academic-records');
    expect(torMatches[0]?.slug).toBe('transcript-of-records');

    const certOnly = filterDocuments(docs, '', 'certifications');
    expect(certOnly.every((d) => d.category === 'certifications')).toBe(true);
  });

  test('formatRequirementsForCopy includes official name, groups, quantities, and notes', () => {
    const tor = loadDocumentBySlug('transcript-of-records');
    expect(tor).toBeDefined();
    const copied = formatRequirementsForCopy(tor!);
    expect(copied).toContain('Transcript of Records (TOR) - Requirements');
    expect(copied).toContain('Base requirements:');
    expect(copied).toContain('[1 original] Valid ID');
    expect(copied).toContain('For a non-graduated TOR:');
  });

  test('Turso repository supports document upsert, verification, and deletion', async () => {
    const slug = `test-doc-${Date.now()}`;
    await upsertDocument(
      {
        slug,
        name: 'Test Document',
        category: 'academic-records',
        shortDescription: 'Temporary test document.',
        aliases: ['temp doc'],
        requirements: [{ items: [{ label: 'Valid ID' }] }],
        steps: [{ title: 'Submit', instructions: 'Submit at window 1.' }],
        resources: [],
        notices: [],
        faqs: [],
        sources: [{ label: 'BulSU Registrar' }],
        updatedDate: '2026-01-01',
      },
      'test-admin',
      TEST_ENV,
    );

    const created = await loadDocumentBySlugFromDb(slug, TEST_ENV);
    expect(created?.name).toBe('Test Document');

    const verifiedDate = await verifyDocumentToday(slug, 'test-admin', TEST_ENV);
    expect(verifiedDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    await deleteDocument(slug, 'test-admin', TEST_ENV);
    expect(await loadDocumentBySlugFromDb(slug, TEST_ENV)).toBeUndefined();
  });
});
