import { asc, eq } from 'drizzle-orm';
import { cellText, toDirectoryRow } from '#lib/directory-columns';
import { savedOfficeMapHref, type DocumentOfficeOption } from '#lib/document-map-links';
import { getDb, type DbEnv, type GearyDb } from '#lib/server/db';
import { directoryRecords, directoryRelationships, mapBuildings, mapLocations } from '#lib/server/db/schema';
import { resolveMapHref, type MapLinkBuilding } from '#lib/resource-links';

function stripPrefix(compositeId: string, buildingId: string): string {
  const prefix = `${buildingId}::`;
  return compositeId.startsWith(prefix) ? compositeId.slice(prefix.length) : compositeId;
}

type OfficeRecord = Parameters<typeof toDirectoryRow>[0] & { status?: string };

function parseRecord(raw: string): OfficeRecord | null {
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as OfficeRecord) : null;
  } catch {
    return null;
  }
}

export async function loadDocumentOffices(env?: DbEnv, existingDb?: GearyDb) {
  const db = existingDb ?? (await getDb(env));
  const [recordRows, buildingRows, locationRows, relationships] = await Promise.all([
    db
      .select({ dataJson: directoryRecords.dataJson })
      .from(directoryRecords)
      .where(eq(directoryRecords.directorySlug, 'satellite-campus-offices'))
      .orderBy(asc(directoryRecords.sortOrder)),
    db
      .select({ id: mapBuildings.id, interactive: mapBuildings.interactive })
      .from(mapBuildings)
      .catch(() => []),
    db
      .select({ id: mapLocations.id, buildingId: mapLocations.buildingId })
      .from(mapLocations)
      .catch(() => []),
    db
      .select({ sourceId: directoryRelationships.sourceId, targetId: directoryRelationships.targetId })
      .from(directoryRelationships)
      .where(eq(directoryRelationships.kind, 'located-at')),
  ]);

  const locationsByBuilding = new Map<string, { id: string }[]>();
  for (const row of locationRows) {
    const list = locationsByBuilding.get(row.buildingId) ?? [];
    list.push({ id: stripPrefix(row.id, row.buildingId) });
    locationsByBuilding.set(row.buildingId, list);
  }

  const buildings: MapLinkBuilding[] = buildingRows.map((row) => ({
    id: row.id,
    interactive: Boolean(row.interactive),
    locations: locationsByBuilding.get(row.id) ?? [],
  }));

  const targetBySource = new Map<string, string>();
  for (const relation of relationships) {
    if (!targetBySource.has(relation.sourceId)) {
      targetBySource.set(relation.sourceId, relation.targetId);
    }
  }

  const offices: DocumentOfficeOption[] = [];
  for (const recordRow of recordRows) {
    const record = parseRecord(recordRow.dataJson);
    if (!record || record.status === 'inactive') continue;
    const row = toDirectoryRow(record);
    const targetId = targetBySource.get('record:satellite-campus-offices:' + record.id);
    let mapHref: string | undefined;
    if (targetId?.startsWith('building:')) {
      mapHref = resolveMapHref(buildings, { building: targetId.slice('building:'.length) });
    } else if (targetId?.startsWith('location:')) {
      const [building, location] = targetId.slice('location:'.length).split('::');
      if (building && location) mapHref = resolveMapHref(buildings, { building, location });
    }
    const explicit = Object.values(row.values)
      .flatMap((value) => (Array.isArray(value) ? value : []))
      .map((link) => savedOfficeMapHref(buildings, link.url))
      .find(Boolean);
    offices.push({ id: row.id, name: row.name, campus: cellText(row.values.campus), mapHref: mapHref ?? explicit });
  }

  offices.sort((a, b) => a.name.localeCompare(b.name) || a.campus.localeCompare(b.campus));
  return { offices, buildings };
}
