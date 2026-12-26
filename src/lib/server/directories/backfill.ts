import { eq } from 'drizzle-orm';
import { cellText, toDirectoryRow } from '#lib/directory-columns';
import { getDb, type DbEnv, type GearyDb } from '#lib/server/db';
import { directoryRelationships, directoryEntities, seedState, articles } from '#lib/server/db/schema';
import { loadDirectoryBySlugFromDb } from '#lib/server/repositories/directories';
import { loadMapDataset } from './locations';
import { loadAllDocumentsFromDb } from './documents';
import { pendingAcreRebuild, syncGuideReferences, syncDocumentIssuer } from './sync-references';
import { resolveMapHref } from '#lib/resource-links';

function normalize(value: string) {
  return value.toLowerCase().replace(/\([^)]*\)/g, '').replace(/\bthe\b/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
}

/** Materialize unambiguous existing office/map associations once during upgrade or first seed. */
export async function backfillCanonicalReferences(env?: DbEnv, existingDb?: GearyDb) {
  const db = existingDb ?? await getDb(env);
  const stateId = 'canonical-directory-references-v1';
  if ((await db.select().from(seedState).where(eq(seedState.id, stateId))).length) return;
  const directory = await loadDirectoryBySlugFromDb('satellite-campus-offices', env);
  const map = await loadMapDataset(env).catch(() => null);
  if (!directory?.records.length || !map) return;
  const documents = await loadAllDocumentsFromDb(env);
  const guides = await db.select().from(articles);

  await db.transaction(async (tx) => {
    for (const record of directory.records) {
      const row = toDirectoryRow(record);
      if (normalize(cellText(row.values.campus)) !== 'main campus') continue;
      const place = normalize(cellText(row.values.location));
      const name = normalize(row.name).replace(/ main campus$/, '');
      const candidates = map.buildings.filter((building) => building.interactive !== false && place &&
        (' ' + place + ' ').includes(' ' + normalize(building.name).replace(/^bulsu /, '') + ' '));
      const matches = candidates.flatMap((building) => building.locations.filter((location) => normalize(location.name) === name)
        .map((location) => ({ building: building.id, location: location.id })));
      const exactBuildings = candidates.filter((building) => normalize(building.name).replace(/^bulsu /, '') === place);
      const destination = matches.length === 1 ? matches[0] : matches.length === 0 && exactBuildings.length === 1 ? { building: exactBuildings[0]!.id } : undefined;
      if (!destination || !resolveMapHref(map.buildings, destination)) continue;
      const targetId = 'location' in destination ? 'location:' + destination.building + '::' + destination.location : 'building:' + destination.building;
      const sourceId = 'record:satellite-campus-offices:' + record.id;
      const [identity] = await tx.select().from(directoryEntities).where(eq(directoryEntities.id, sourceId));
      if (identity) await tx.insert(directoryRelationships).values({
        id: 'office-location:' + record.id, kind: 'located-at', sourceId, targetId,
      }).onConflictDoNothing();
    }
    for (const document of documents) await syncDocumentIssuer(tx, document);
    for (const guide of guides) await syncGuideReferences(tx, guide.slug, guide.html);
    await tx.insert(seedState).values([{ id: stateId }, { id: pendingAcreRebuild }]).onConflictDoNothing();
  });
}
