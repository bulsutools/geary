import { describe, expect, test } from 'bun:test';
import {
  formatDirectoryContactForCopy,
  filterStudentOrgs,
  getDirectoryCollectionMeta,
} from '../../src/lib/directories';
import {
  LEGACY_ARTICLE_TO_DIRECTORY_SLUG,
  loadAllDirectories,
  loadDirectoryBySlug,
} from '../../src/content/directories';

describe('Directories content model and helpers', () => {
  test('loads student-organizations directory with all 119 migrated records and unique IDs', () => {
    const dirs = loadAllDirectories();
    expect(dirs.length).toBe(1);

    const orgs = loadDirectoryBySlug('student-organizations');
    expect(orgs).toBeDefined();
    expect(orgs?.records.length).toBe(119);

    const ids = new Set(orgs?.records.map((r) => r.id));
    expect(ids.size).toBe(119);

    const withoutLinks = orgs?.records.filter((r) => r.links.length === 0) ?? [];
    expect(withoutLinks.length).toBe(5);
    expect(LEGACY_ARTICLE_TO_DIRECTORY_SLUG.get('student-organizations-directory')).toBe(
      'student-organizations',
    );
    expect(getDirectoryCollectionMeta('student-organizations').title).toBe('Student Organizations');
  });

  test('filterStudentOrgs filters by query, acronym, scope, category, college, and sorts alphabetically', () => {
    const orgs = loadDirectoryBySlug('student-organizations')!;

    const byAcronym = filterStudentOrgs(orgs.records, { query: 'SWITS' });
    expect(byAcronym.length).toBe(1);
    expect(byAcronym[0]?.name).toContain('Society for the Welfare of Information Technology Students');

    const cict = filterStudentOrgs(orgs.records, { scope: 'college-based', college: 'CICT' });
    expect(cict.length).toBe(6);

    const academic = filterStudentOrgs(orgs.records, {
      scope: 'university-wide',
      category: 'Academic',
    });
    expect(academic.length).toBe(10);

    const sortedAsc = filterStudentOrgs(cict, { sort: 'name-asc' });
    expect(sortedAsc[0]?.name.localeCompare(sortedAsc[sortedAsc.length - 1]!.name)).toBeLessThan(0);

    const sortedDesc = filterStudentOrgs(cict, { sort: 'name-desc' });
    expect(sortedDesc[0]?.name.localeCompare(sortedDesc[sortedDesc.length - 1]!.name)).toBeGreaterThan(0);
  });

  test('formatDirectoryContactForCopy formats label and trimmed value', () => {
    expect(formatDirectoryContactForCopy('Email', '  registrar@bulsu.edu.ph  ')).toBe(
      'Email: registrar@bulsu.edu.ph',
    );
  });
});
