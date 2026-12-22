import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { sql } from 'drizzle-orm';
import { seedDatabase } from '../../scripts/seed-db';
import { getDb } from '../../src/lib/server/db';
import { loadAllDirectoriesFromDb, loadDirectoryBySlugFromDb } from '../../src/lib/server/repositories/directories';
import { loadMapDataset } from '../../src/lib/server/repositories/map';
import { listDirectoryRelationships, listUnresolvedLegacyRelationships, saveDirectoryRelationship } from '../../src/lib/server/directories/relationships';
import { publicDirectoryRelationships } from '../../src/lib/server/directories/public-relations';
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
  test('discovers all typed collections without creating duplicate JSON records', async () => {
    const collections = await loadAllDirectoriesFromDb(env);
    for (const slug of ['campus-map-directory', 'university-documents', 'academic-calendar-ay-2026-2027']) {
      expect(collections.find((collection) => collection.slug === slug)?.records.length).toBeGreaterThan(0);
    }
    const publicLocations = collections.find((collection) => collection.slug === 'campus-map-directory')?.records ?? [];
    expect(publicLocations.some((record) => record.id.startsWith('walkway:') || ('category' in record && record.category === 'Building entrance'))).toBe(false);
    const adminLocations = (await loadDirectoryBySlugFromDb('campus-map-directory', env, true))?.records ?? [];
    const walkway = adminLocations.find((record) => record.id.startsWith('walkway:'));
    expect(walkway && 'details' in walkway ? walkway.details : '').toMatch(/path$/);
    const copies = await db.all<{ total: number }>(sql`select count(*) total from directory_records where directory_slug in ('campus-map-directory','university-documents','academic-calendar-ay-2026-2027')`);
    expect(copies[0]?.total).toBe(0);
    const orphaned = await db.all(sql`pragma foreign_key_check`);
    expect(orphaned).toEqual([]);
  });

  test('typed storage updates appear in both directory and specialized presentation', async () => {
    const original = (await loadMapDataset(env)).buildings.find((building) => building.id === 'flores-hall')!;
    await db.run(sql`update map_buildings set name='Flores Hall updated',center_x=123.5 where id='flores-hall'`);
    const directory = await loadDirectoryBySlugFromDb('campus-map-directory', env);
    expect(directory?.records.find((record) => record.id === original.id)?.name).toBe('Flores Hall updated');
    const building = (await loadMapDataset(env)).buildings.find((item) => item.id === original.id)!;
    expect(building.name).toBe('Flores Hall updated');
    expect(building.center.x).toBe(123.5);
    await db.run(sql`update map_buildings set name=${original.name},center_x=${original.center.x} where id=${original.id}`);
  });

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

test('campus map directory and map locations use the same stored links', async () => {
  const { mapLocationLinks } = await import('../../src/lib/map-location-links');
  const id = 'flores-hall::clinic';
  const stored = await db.get<{ links_json: string }>(sql`select links_json from map_locations where id = ${id}`);
  expect(stored).toBeDefined();
  const link: DirectoryLink = { kind: 'facebook', label: 'Clinic Facebook', url: 'https://www.facebook.com/example' };
  try {
    await db.run(sql`update map_locations set links_json = ${JSON.stringify([link])} where id = ${id}`);
    const [map, directory] = await Promise.all([
      loadMapDataset(env),
      loadDirectoryBySlugFromDb('campus-map-directory', env),
    ]);
    const location = map.buildings.find(({ id }) => id === 'flores-hall')?.locations.find(({ id }) => id === 'clinic');
    expect(mapLocationLinks(location?.links)).toEqual([link]);
    const entry = directory?.records.find((record) => record.id === id);
    expect(entry && 'links' in entry && entry.links).toContainEqual(link);
  } finally {
    await db.run(sql`update map_locations set links_json = ${stored!.links_json} where id = ${id}`);
  }
});
