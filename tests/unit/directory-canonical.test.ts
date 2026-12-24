import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { sql } from 'drizzle-orm';
import { seedDatabase } from '../../scripts/seed-db';
import { getDb } from '../../src/lib/server/db';
import { loadAllDirectoriesFromDb, loadDirectoryBySlugFromDb, loadDirectorySummariesFromDb } from '../../src/lib/server/repositories/directories';
import { loadMapDataset } from '../../src/lib/server/repositories/map';
import { listDirectoryRelationships, listUnresolvedLegacyRelationships, saveDirectoryRelationship } from '../../src/lib/server/directories/relationships';
import { loadPublicRelationshipsForEntities, publicDirectoryRelationships } from '../../src/lib/server/directories/public-relations';
import { searchGearyResources } from '../../src/lib/server/geary-resource-catalog';
import { updateMapConfigPaths } from '../../src/lib/server/repositories/admin';
import type { DirectoryLink } from '../../src/lib/directory-schema';

const folder = mkdtempSync(join(tmpdir(), 'geary-canonical-test-'));
const env = { TURSO_DATABASE_URL: 'file:' + join(folder, 'test.db') };
const db = await getDb(env);

beforeAll(async () => {
  await migrate(db, { migrationsFolder: './drizzle' });
  await seedDatabase(env.TURSO_DATABASE_URL);
});
afterAll(() => rmSync(folder, { recursive: true, force: true }));

describe('Canonical directory foundation', () => {
  test('enforces relationship endpoints and supports reverse discovery', async () => {
    const sourceId = 'record:satellite-campus-offices:main-campus-office-of-the-university-registrar';
    const targetId = 'location:flores-hall::registrar';
    await saveDirectoryRelationship({ kind: 'located-at', sourceId, targetId }, 'test-admin', env);
    await saveDirectoryRelationship({ kind: 'located-at', sourceId, targetId }, 'test-admin', env);
    const reverse = await listDirectoryRelationships(targetId, env);
    expect(reverse.filter((relation) => relation.kind === 'located-at' && relation.sourceId === sourceId)).toHaveLength(1);
    expect(reverse.some((relation) => relation.kind === 'contained-in' && relation.targetId === 'building:flores-hall')).toBe(true);
    await expect(saveDirectoryRelationship({ kind: 'located-at', sourceId, targetId: 'location:missing' }, 'test-admin', env)).rejects.toThrow('unavailable');
    await db.run(sql`delete from map_locations where id='flores-hall::registrar'`);
    expect(await listDirectoryRelationships(targetId, env)).toEqual([]);
    expect(await db.all(sql`pragma foreign_key_check`)).toEqual([]);
  });

  test('walkway IDs survive geometry edits and deletion of an earlier walkway', async () => {
    const before = await db.all<{ id: string; svg_path: string }>(sql`select id,svg_path from map_paths where campus='main' order by sort_order`);
    const edited = 'M0 0 L10 10';
    await updateMapConfigPaths({ paths: [edited, ...before.slice(1).map((path) => path.svg_path)] }, 'test-admin', env);
    const afterEdit = await db.all<{ id: string; svg_path: string }>(sql`select id,svg_path from map_paths where campus='main' order by sort_order`);
    expect(afterEdit[0]?.id).toBe(before[0]?.id);
    expect(afterEdit[0]?.svg_path).toBe(edited);
    await updateMapConfigPaths({ paths: afterEdit.slice(1).map((path) => path.svg_path) }, 'test-admin', env);
    const afterDelete = await db.all<{ id: string }>(sql`select id from map_paths where campus='main' order by sort_order`);
    expect(afterDelete.map((path) => path.id)).toEqual(before.slice(1).map((path) => path.id));
    expect((await loadMapDataset(env)).paths).toEqual(before.slice(1).map((path) => path.svg_path));
  });

  test('reports preserved unresolved legacy relationship rows without guessing', async () => {
    await db.run(sql`
      INSERT INTO cross_feature_relationships (id, kind, owner_domain, owner_id, target_domain, target_id, label)
      VALUES ('legacy-orphan-1', 'located-at', 'directory', 'bulsu-offices:missing-office', 'map', 'flores-hall::missing-room', 'Missing room')
    `);
    const unresolved = await listUnresolvedLegacyRelationships(env);
    expect(unresolved.some((row) => row.id === 'legacy-orphan-1' && row.missingEndpoint === 'both')).toBe(true);
  });

  test('resolves public cross-feature relationships across document, office, location, and event', async () => {
    const mapData = await loadMapDataset(env);
    const cashier = mapData.buildings.find((b) => b.id === 'flores-hall')?.locations.find((l) => l.id === 'flores-cashier');
    expect(cashier).toBeDefined();
    const officeId = 'record:satellite-campus-offices:main-campus-office-of-the-university-registrar';
    await saveDirectoryRelationship({ kind: 'located-at', sourceId: officeId, targetId: 'location:flores-hall::flores-cashier' }, 'test-admin', env);
    await saveDirectoryRelationship({ kind: 'requires', sourceId: 'event:2027-04-10', targetId: 'document:transcript-of-records' }, 'test-admin', env);
    const rels = await publicDirectoryRelationships(env);
    expect(rels[officeId]?.some((item) => item.href.includes('/map?building=flores-hall'))).toBe(true);
    expect(rels['event:2027-04-10']?.some((item) => item.href === '/documents/transcript-of-records')).toBe(true);
  });
});

test('map locations preserve stored links and contact details', async () => {
  const { contactLinks, mapLocationLinks } = await import('../../src/lib/map-location-links');
  const id = 'flores-hall::clinic';
  const stored = await db.get<{ links_json: string; phone: string | null; emails_json: string }>(
    sql`select links_json, phone, emails_json from map_locations where id = ${id}`,
  );
  expect(stored).toBeDefined();
  const link: DirectoryLink = { kind: 'facebook', label: 'Clinic Facebook', url: 'https://www.facebook.com/example' };
  try {
    await db.run(sql`update map_locations set links_json = ${JSON.stringify([link])}, phone = '(044) 123-4567',
      emails_json = '["clinic@bulsu.edu.ph","not-an-email"]' where id = ${id}`);
    const map = await loadMapDataset(env);
    const location = map.buildings.find(({ id }) => id === 'flores-hall')?.locations.find(({ id }) => id === 'clinic');
    expect(mapLocationLinks(location?.links)).toEqual([link]);
    const contacts = contactLinks(location?.phone, location?.emails);
    expect(contacts).toContainEqual({ kind: 'phone', label: 'Call (044) 123-4567', url: 'tel:0441234567' });
    expect(contacts).toContainEqual({ kind: 'email', label: 'Email clinic@bulsu.edu.ph', url: 'mailto:clinic@bulsu.edu.ph' });
    expect(contacts.some((item) => item.url.includes('not-an-email'))).toBe(false);
  } finally {
    await db.run(sql`update map_locations set links_json = ${stored!.links_json}, phone = ${stored!.phone},
      emails_json = ${stored!.emails_json} where id = ${id}`);
  }
});

test('documents, campus map, and academic calendar stand alone outside directories like student guides', async () => {
  const standaloneSlugs = ['university-documents', 'campus-map-directory', 'academic-calendar-ay-2026-2027'];
  const allDirs = await loadAllDirectoriesFromDb(env);
  const summaries = await loadDirectorySummariesFromDb(env);
  for (const slug of standaloneSlugs) {
    expect(await loadDirectoryBySlugFromDb(slug, env)).toBeUndefined();
    expect(allDirs.some((collection) => collection.slug === slug)).toBe(false);
    expect(summaries.some((collection) => collection.slug === slug)).toBe(false);
    expect(await db.all(sql`select id from directory_entities where id = ${'collection:' + slug}`)).toEqual([]);
  }

  for (const kind of ['guide', 'document', 'building', 'location', 'college', 'park', 'gate', 'walkway', 'event']) {
    const identities = await db.all<{ id: string; collection_slug: string | null }>(
      sql`select id, collection_slug from directory_entities where kind = ${kind}`,
    );
    expect(identities.length).toBeGreaterThan(0);
    expect(identities.every((identity) => identity.collection_slug === null)).toBe(true);
  }
  const recordIdentities = await db.all<{ id: string; collection_slug: string | null }>(
    sql`select id, collection_slug from directory_entities where kind = 'record'`,
  );
  expect(recordIdentities.length).toBeGreaterThan(0);
  expect(recordIdentities.every((identity) => typeof identity.collection_slug === 'string' && identity.collection_slug.length > 0)).toBe(true);

  await db.run(sql`insert or ignore into directory_relationships (id, kind, source_id, target_id)
    values ('test-standalone-rel', 'requires', 'event:2027-04-10', 'document:transcript-of-records')`);
  try {
    const related = await loadPublicRelationshipsForEntities(['event:2027-04-10'], env, db);
    expect(related['event:2027-04-10']?.some((item) => item.href === '/documents/transcript-of-records')).toBe(true);
  } finally {
    await db.run(sql`delete from directory_relationships where id = 'test-standalone-rel'`);
  }

  const directoryResources = await searchGearyResources(db, 'directory', '', '');
  for (const slug of standaloneSlugs) {
    expect(directoryResources.some((resource) => resource.id === slug || resource.id.startsWith(slug + ':'))).toBe(false);
  }
  expect(await db.all(sql`pragma foreign_key_check`)).toEqual([]);
});

test('former standalone directory URLs redirect to their standalone pages', async () => {
  const {
    universityDocumentsRedirect,
    campusMapDirectoryRedirect,
    academicCalendarDirectoryRedirect,
  } = await import('../../src/lib/directory-collections');

  expect(universityDocumentsRedirect(null)).toBe('/documents');
  expect(universityDocumentsRedirect('transcript-of-records')).toBe('/documents/transcript-of-records');
  expect(universityDocumentsRedirect(undefined, true)).toBe('/admin/documents');
  expect(universityDocumentsRedirect('transcript-of-records', true)).toBe('/admin/documents/transcript-of-records');

  expect(campusMapDirectoryRedirect(null)).toBe('/map');
  expect(campusMapDirectoryRedirect('flores-hall')).toBe('/map?building=flores-hall');
  expect(campusMapDirectoryRedirect('flores-hall::clinic')).toBe('/map?building=flores-hall&location=clinic');
  expect(campusMapDirectoryRedirect('park:1')).toBe('/map');
  expect(campusMapDirectoryRedirect('flores-hall::clinic', true)).toBe('/admin/map?building=flores-hall&location=clinic');
  expect(campusMapDirectoryRedirect(null, true)).toBe('/admin/map');

  expect(academicCalendarDirectoryRedirect(null)).toBe('/calendar');
  expect(academicCalendarDirectoryRedirect('2027-04-10')).toBe('/calendar?event=2027-04-10');
  expect(academicCalendarDirectoryRedirect('2027-04-10', true)).toBe('/admin/calendar');

  for (const route of ['src/routes/directories/[slug]/+page.server.ts', 'src/routes/admin/directories/[slug]/+page.server.ts']) {
    const src = readFileSync(route, 'utf8');
    expect(src).toContain("params.slug === 'university-documents'");
    expect(src).toContain('CAMPUS_MAP_DIRECTORY_SLUGS.has(params.slug)');
    expect(src).toContain('ACADEMIC_CALENDAR_DIRECTORY_SLUGS.has(params.slug)');
  }
});

test('renamed student directory slugs redirect and carry their record ids', async () => {
  const { renamedDirectorySlug, renamedDirectorySearch } = await import('../../src/lib/directory-collections');
  expect(renamedDirectorySlug('cultural-groups')).toBe('student-cultural-groups');
  expect(renamedDirectorySlug('local-student-councils')).toBe('student-governments');
  expect(renamedDirectorySlug('bulsu-programs')).toBe('bulsu-programs-ay-2027-2028');
  expect(renamedDirectorySlug('student-cultural-groups')).toBeUndefined();
  expect(renamedDirectorySlug('constructor')).toBeUndefined();

  const search = (path: string) => {
    const url = new URL(path, 'https://geary.test');
    return renamedDirectorySearch(url.pathname.split('/').pop()!, url);
  };
  expect(search('/directories/cultural-groups')).toBe('');
  expect(search('/directories/cultural-groups?record=cultural-groups:chorale')).toBe('?record=student-cultural-groups%3Achorale');
  expect(search('/admin/directories/local-student-councils?record=local-student-councils:cict&x=1')).toBe('?record=student-governments%3Acict&x=1');
  expect(search('/directories/cultural-groups?q=a%20b')).toBe('?q=a%20b');
});

test('retired campus map and academic calendar directory collections stay off admin directories', async () => {
  const { isRetiredStandaloneDirectorySlug } = await import('../../src/lib/directory-collections');
  expect(isRetiredStandaloneDirectorySlug('campus-map-directory')).toBe(true);
  expect(isRetiredStandaloneDirectorySlug('academic-calendar-ay-2026-2027')).toBe(true);
  expect(isRetiredStandaloneDirectorySlug('student-organizations')).toBe(false);

  const adminList = readFileSync('src/routes/admin/directories/+page.server.ts', 'utf8');
  expect(adminList).toContain('isRetiredStandaloneDirectorySlug');

  const beforeBuildings = await db.all<{ n: number }>(sql`select count(*) as n from map_buildings`);
  const beforeEvents = await db.all<{ n: number }>(sql`select count(*) as n from calendar_events`);
  const beforeDirs = await db.all<{ slug: string }>(sql`select slug from directory_collections order by slug`);

  await db.run(sql`insert into directory_collections (slug, title, description, icon, record_type, updated_date, sources_json)
    values
      ('campus-map-directory', 'Campus Map Directory', ' leftover map directory', 'campus', 'location', '2026-12-21', '[]'),
      ('academic-calendar-ay-2026-2027', 'Academic Calendar (A.Y. 2026-2027)', ' leftover calendar directory', 'academics', 'event', '2026-12-21', '[]')`);

  const leftoverSql = readFileSync('drizzle/0033_drop_standalone_directory_collections.sql', 'utf8');
  for (const statement of leftoverSql.split('--> statement-breakpoint').map((part) => part.trim()).filter(Boolean)) {
    await db.run(sql.raw(statement));
  }

  expect(await db.all(sql`select slug from directory_collections where slug in ('campus-map-directory', 'academic-calendar-ay-2026-2027')`)).toEqual([]);
  expect(await db.all(sql`select id from directory_entities where id in ('collection:campus-map-directory', 'collection:academic-calendar-ay-2026-2027')`)).toEqual([]);
  expect(await db.all<{ slug: string }>(sql`select slug from directory_collections order by slug`)).toEqual(beforeDirs);
  expect(await db.all<{ n: number }>(sql`select count(*) as n from map_buildings`)).toEqual(beforeBuildings);
  expect(await db.all<{ n: number }>(sql`select count(*) as n from calendar_events`)).toEqual(beforeEvents);
  expect(await db.all(sql`pragma foreign_key_check`)).toEqual([]);
  expect((await loadAllDirectoriesFromDb(env)).some((dir) => isRetiredStandaloneDirectorySlug(dir.slug))).toBe(false);
});
