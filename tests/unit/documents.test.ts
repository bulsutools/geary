import { describe, expect, test } from 'bun:test';
import {
  ALL_DOCUMENTS,
  LEGACY_ARTICLE_TO_DOCUMENT_SLUG,
  loadAllDocuments,
  loadDocumentBySlug,
} from '../../src/content/documents';
import { filterDocuments, formatRequirementsForCopy } from '../../src/lib/documents';

describe('Documents content model and helpers', () => {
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
});
