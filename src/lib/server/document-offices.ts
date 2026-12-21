import { eq } from 'drizzle-orm';
import { cellText, toDirectoryRow } from '#lib/directory-columns';
import { savedOfficeMapHref, type DocumentOfficeOption } from '#lib/document-map-links';
import { getDb, type DbEnv } from '#lib/server/db';
import { directoryRelationships } from '#lib/server/db/schema';
import { loadDirectoryBySlugFromDb } from '#lib/server/repositories/directories';
import { loadMapDataset } from '#lib/server/repositories/map';
import { resolveMapHref } from '#lib/resource-links';

export async function loadDocumentOffices(env?: DbEnv) {
  const db = await getDb(env);
  const [directory, map, relationships] = await Promise.all([
    loadDirectoryBySlugFromDb('satellite-campus-offices', env),
    loadMapDataset(env).catch(() => null),
    db.select().from(directoryRelationships).where(eq(directoryRelationships.kind, 'located-at')),
  ]);
  const buildings = map?.buildings ?? [];
  const offices: DocumentOfficeOption[] = (directory?.records ?? [])
    .filter((record) => record.status !== 'inactive')
    .map((record) => {
      const row = toDirectoryRow(record);
      const targetId = relationships.find((relation) => relation.sourceId === 'record:satellite-campus-offices:' + record.id)?.targetId;
      let mapHref: string | undefined;
      if (targetId?.startsWith('building:')) mapHref = resolveMapHref(buildings, { building: targetId.slice('building:'.length) });
      else if (targetId?.startsWith('location:')) {
        const [building, location] = targetId.slice('location:'.length).split('::');
        if (building && location) mapHref = resolveMapHref(buildings, { building, location });
      }
      const explicit = Object.values(row.values).flatMap((value) => Array.isArray(value) ? value : [])
        .map((link) => savedOfficeMapHref(buildings, link.url)).find(Boolean);
      return { id: row.id, name: row.name, campus: cellText(row.values.campus), mapHref: mapHref ?? explicit };
    });
  offices.sort((a, b) => a.name.localeCompare(b.name) || a.campus.localeCompare(b.campus));
  return { offices, buildings };
}
