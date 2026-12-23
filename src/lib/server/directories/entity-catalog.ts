import { inArray, sql } from 'drizzle-orm';
import { getDb, type DbEnv, type GearyDb } from '#lib/server/db';
import { directoryEntities } from '#lib/server/db/schema';

export const canonicalEntityCatalog = sql`
select e.*,
case e.kind
 when 'building' then b.name
 when 'location' then ml.name
 when 'college' then mc.name
 when 'park' then mp.name
 when 'gate' then mg.name
 when 'walkway' then case when mpa.id is not null then mpa.campus || ' walkway #' || (mpa.sort_order+1) end
 when 'document' then d.name
 when 'event' then ce.title
 when 'guide' then a.title
 when 'record' then coalesce(json_extract(dr.data_json,'$.name'), dc.title)
end name,
case
 when e.kind='event' then case when ce.id is not null then ce.lifecycle='active' end
 when e.kind='guide' then not exists(select 1 from documents where legacy_article_slug=e.record_id)
  and not exists(select 1 from directory_collections where legacy_article_slug=e.record_id)
 when e.kind='record' then coalesce(case when dr.id is not null then coalesce(json_extract(dr.data_json,'$.status'),'active')!='inactive' end, 1)
 when e.kind='building' then b.interactive
 when e.kind='location' then mlb.interactive
 else 1
end available
from directory_entities e
left join map_buildings b on e.kind='building' and b.id=e.record_id
left join map_locations ml on e.kind='location' and ml.id=e.record_id
left join map_buildings mlb on e.kind='location' and mlb.id=ml.building_id
left join map_colleges mc on e.kind='college' and mc.id=e.record_id
left join map_parks mp on e.kind='park' and mp.id=cast(e.record_id as integer)
left join map_gates mg on e.kind='gate' and mg.id=cast(e.record_id as integer)
left join map_paths mpa on e.kind='walkway' and mpa.id=e.record_id
left join documents d on e.kind='document' and d.slug=e.record_id
left join calendar_events ce on e.kind='event' and ce.id=e.record_id
left join articles a on e.kind='guide' and a.slug=e.record_id
left join directory_records dr on e.kind='record' and dr.id=e.record_id
left join directory_collections dc on e.kind='record' and ('collection:' || dc.slug)=e.record_id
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
