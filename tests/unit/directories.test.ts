import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { unlinkSync } from 'node:fs';
import { resolve } from 'node:path';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { eq } from 'drizzle-orm';
import {
  filterOffices,
  filterPrograms,
  filterStudentOrgs,
  formatDirectoryContactForCopy,
  getDirectoryCollectionMeta,
} from '../../src/lib/directories';
import {
  LEGACY_ARTICLE_TO_DIRECTORY_SLUG,
  loadAllDirectories,
  loadDirectoryBySlug,
} from '../../src/content/directories';
import { getDb } from '../../src/lib/server/db';
import {
  deleteDirectoryRecord,
  updateDirectoryCollection,
  upsertDirectoryRecord,
  verifyDirectoryToday,
} from '../../src/lib/server/repositories/admin';
import { loadDirectoryBySlugFromDb } from '../../src/lib/server/repositories/directories';
import { directoryCollections } from '../../src/lib/server/db/schema';

const TEST_DB_PATH = resolve(import.meta.dir, '.tmp-directories.db');
const TEST_ENV = { TURSO_DATABASE_URL: `file:${TEST_DB_PATH}` };

describe('Directories content model and helpers', () => {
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
  test('loads student-organizations directory with all 119 migrated records and unique IDs', () => {
    const dirs = loadAllDirectories();
    expect(dirs.length).toBe(3);

    const orgs = loadDirectoryBySlug('student-organizations');
    expect(orgs && !('isCustom' in orgs) && orgs.slug === 'student-organizations').toBe(true);
    if (!orgs || 'isCustom' in orgs || orgs.slug !== 'student-organizations') return;
    expect(orgs.records.length).toBe(119);

    const ids = new Set(orgs.records.map((r) => r.id));
    expect(ids.size).toBe(119);

    const withoutLinks = orgs.records.filter((r) => r.links.length === 0);
    expect(withoutLinks.length).toBe(5);
    expect(LEGACY_ARTICLE_TO_DIRECTORY_SLUG.get('student-organizations-directory')).toBe(
      'student-organizations',
    );
    expect(getDirectoryCollectionMeta('student-organizations').title).toBe('Student Organizations');
  });

  test('filterStudentOrgs filters by query, acronym, scope, category, college, and sorts alphabetically', () => {
    const orgs = loadDirectoryBySlug('student-organizations');
    if (!orgs || 'isCustom' in orgs || orgs.slug !== 'student-organizations') {
      throw new Error('Expected student-organizations');
    }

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

  test('loads bulsu-programs-ay-2027-2028 directory with all 107 records and filters by campus, college, exam type, and new flag', () => {
    const programs = loadDirectoryBySlug('bulsu-programs-ay-2027-2028');
    expect(programs && !('isCustom' in programs) && programs.slug === 'bulsu-programs-ay-2027-2028').toBe(true);
    if (!programs || 'isCustom' in programs || programs.slug !== 'bulsu-programs-ay-2027-2028') return;
    expect(programs.records.length).toBe(107);

    const newPrograms = filterPrograms(programs.records, { newOnly: true });
    expect(newPrograms.length).toBe(7);

    const sanRafael = filterPrograms(programs.records, { campus: 'San Rafael', examType: 'board' });
    expect(sanRafael.length).toBe(3);

    const byAlias = filterPrograms(programs.records, { query: 'BSIT', campus: 'Malolos' });
    expect(byAlias.length).toBe(1);
    expect(byAlias[0]?.college?.abbr).toBe('CICT');
  });

  test('loads bulsu-offices directory with all 40 records and filters by campus and query', () => {
    const offices = loadDirectoryBySlug('satellite-campus-offices');
    expect(offices && !('isCustom' in offices) && offices.slug === 'satellite-campus-offices').toBe(true);
    if (!offices || 'isCustom' in offices || offices.slug !== 'satellite-campus-offices') return;
    expect(offices.records.length).toBe(40);

    const hrmo = filterOffices(offices.records, { query: 'hrmo@bulsu.edu.ph' });
    expect(hrmo.length).toBe(1);
    expect(hrmo[0]?.emails.length).toBe(2);

    const bustos = filterOffices(offices.records, { campus: 'Bustos Campus' });
    expect(bustos.length).toBe(6);
  });

  test('formatDirectoryContactForCopy formats label and trimmed value', () => {
    expect(formatDirectoryContactForCopy('Email', '  registrar@bulsu.edu.ph  ')).toBe(
      'Email: registrar@bulsu.edu.ph',
    );
  });

  test('Turso repository supports directory record upsert, verification, and deletion', async () => {
    const id = `test-office-${Date.now()}`;
    await upsertDirectoryRecord(
      'satellite-campus-offices',
      {
        id,
        name: 'Test Office',
        campus: 'Main Campus',
        location: 'Test Hall',
        emails: ['test@bulsu.edu.ph'],
        links: [],
        aliases: [],
      },
      'test-admin',
      TEST_ENV,
    );

    const dir = await loadDirectoryBySlugFromDb('satellite-campus-offices', TEST_ENV);
    expect(dir && !('isCustom' in dir) && dir.records.some((r) => r.id === id)).toBe(true);

    const verifiedDate = await verifyDirectoryToday('satellite-campus-offices', 'test-admin', TEST_ENV);
    expect(verifiedDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    await deleteDirectoryRecord('satellite-campus-offices', id, 'test-admin', TEST_ENV);
    const afterDelete = await loadDirectoryBySlugFromDb('satellite-campus-offices', TEST_ENV);
    expect(afterDelete && !('isCustom' in afterDelete) && afterDelete.records.some((r) => r.id === id)).toBe(false);
  });

  test('clears optional directory notes without changing the saved columns', async () => {
    const directory = (await loadDirectoryBySlugFromDb('student-organizations', TEST_ENV))!;
    const input = {
      slug: directory.slug,
      title: directory.title,
      description: directory.description,
      updatedDate: directory.updatedDate.toISOString().slice(0, 10),
      sources: directory.sources,
      columns: directory.columns,
    };
    await updateDirectoryCollection({ ...input, notes: 'Temporary note' }, 'test-admin', TEST_ENV);
    await updateDirectoryCollection(input, 'test-admin', TEST_ENV);
    expect((await loadDirectoryBySlugFromDb(directory.slug, TEST_ENV))?.notes).toBe('Temporary note');

    await updateDirectoryCollection({ ...input, notes: '  ' }, 'test-admin', TEST_ENV);
    const db = await getDb(TEST_ENV);
    const [row] = await db.select({ notes: directoryCollections.notes }).from(directoryCollections)
      .where(eq(directoryCollections.slug, directory.slug));
    expect(row?.notes).toBeNull();
    expect((await loadDirectoryBySlugFromDb(directory.slug, TEST_ENV))?.columns).toEqual(directory.columns);
  });
});
