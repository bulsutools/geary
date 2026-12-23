import { inArray, sql } from 'drizzle-orm';
import { getDb, type DbEnv, type GearyDb } from '#lib/server/db';
import { directoryEntities } from '#lib/server/db/schema';

export const canonicalEntityCatalog = sql`
select e.*,
case e.kind
 when 'building' then (select name from map_buildings where id=e.record_id)
 when 'location' then (select name from map_locations where id=e.record_id)
 when 'college' then (select name from map_colleges where id=e.record_id)
 when 'park' then (select name from map_parks where id=cast(e.record_id as integer))
 when 'gate' then (select name from map_gates where id=cast(e.record_id as integer))
 when 'walkway' then (select campus || ' walkway #' || (sort_order+1) from map_paths where id=e.record_id)
 when 'document' then (select name from documents where slug=e.record_id)
 when 'event' then (select title from calendar_events where id=e.record_id)
 when 'guide' then (select title from articles where slug=e.record_id)
 when 'record' then coalesce((select json_extract(data_json,'$.name') from directory_records where id=e.record_id),
  (select title from directory_collections where 'collection:' || slug=e.record_id))
end name,
case
 when e.kind='event' then (select lifecycle='active' from calendar_events where id=e.record_id)
 when e.kind='guide' then not exists(select 1 from documents where legacy_article_slug=e.record_id)
  and not exists(select 1 from directory_collections where legacy_article_slug=e.record_id)
 when e.kind='record' then coalesce((select coalesce(json_extract(data_json,'$.status'),'active')!='inactive' from directory_records where id=e.record_id),1)
 when e.kind='building' then (select interactive from map_buildings where id=e.record_id)
 when e.kind='location' then (select b.interactive from map_locations l join map_buildings b on b.id=l.building_id where l.id=e.record_id)
 else 1
end available
from directory_entities e
`;

export type CanonicalEntitySummary = {
  id: string; kind: string; record_id: string; collection_slug: string | null; name: string; available: number;
};

export async function searchDirectoryEntities(query: string, exclude: string, env?: DbEnv, existingDb?: GearyDb) {
  const db = existingDb ?? (await getDb(env));
  return db.all<CanonicalEntitySummary>(sql`select * from (${canonicalEntityCatalog}) where id!=${exclude}
    and name is not null and instr(lower(name || ' ' || coalesce(collection_slug,'')),${query.trim().toLowerCase()})>0
    order by name collate nocase,id limit 40`);
}

export async function directoryRelationshipDetails(entityId: string, env?: DbEnv, existingDb?: GearyDb) {
  const db = existingDb ?? (await getDb(env));
  return db.all<{
    id: string; kind: string; sourceId: string; targetId: string;
    sourceName: string; targetName: string; sourceAvailable: number; targetAvailable: number;
  }>(sql`select r.id,r.kind,r.source_id sourceId,r.target_id targetId,
    s.name sourceName,t.name targetName,s.available sourceAvailable,t.available targetAvailable
    from directory_relationships r
    join (${canonicalEntityCatalog}) s on s.id=r.source_id join (${canonicalEntityCatalog}) t on t.id=r.target_id
    where r.source_id=${entityId} or r.target_id=${entityId}
    order by r.kind,sourceName,targetName`);
}

export async function loadDirectoryEntitiesByIds(
  ids: readonly string[],
  env?: DbEnv,
  existingDb?: GearyDb,
): Promise<CanonicalEntitySummary[]> {
  if (ids.length === 0) return [];
  const db = existingDb ?? (await getDb(env));
  const uniqueIds = Array.from(new Set(ids));
  const results: CanonicalEntitySummary[] = [];
  for (let i = 0; i < uniqueIds.length; i += 200) {
    const chunk = uniqueIds.slice(i, i + 200);
    const rows = await db.all<CanonicalEntitySummary>(
      sql`select * from (${canonicalEntityCatalog}) where id in (${sql.join(
        chunk.map((id) => sql`${id}`),
        sql`, `,
      )}) and name is not null`,
    );
    results.push(...rows);
  }
  return results;
}

export async function loadDirectoryEntitiesByCollection(
  collectionSlug: string,
  env?: DbEnv,
  existingDb?: GearyDb,
) {
  const db = existingDb ?? (await getDb(env));
  return db
    .select({ id: directoryEntities.id, kind: directoryEntities.kind, recordId: directoryEntities.recordId })
    .from(directoryEntities)
    .where(inArray(directoryEntities.collectionSlug, [collectionSlug]));
}

export async function allDirectoryEntities(env?: DbEnv, existingDb?: GearyDb) {
  const db = existingDb ?? (await getDb(env));
  return db.all<CanonicalEntitySummary>(sql`select * from (${canonicalEntityCatalog}) where name is not null`);
}
