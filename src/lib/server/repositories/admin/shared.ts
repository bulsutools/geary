import { desc, inArray, sql } from 'drizzle-orm';
import { type CachePurgeEnv } from '#lib/server/cache-purge';
import { getDb, type DbEnv, type GearyDb } from '#lib/server/db';
import {
  adminAuditLogs,
  adminUsers,
  articles,
  calendarEvents,
  directoryCollections,
  documents,
  mapBuildings,
  mapLocations,
} from '#lib/server/db/schema';

export const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export type AdminRuntimeEnv = DbEnv & CachePurgeEnv;


export async function recordAudit(
  db: Pick<GearyDb, 'insert'>,
  entry: {
    actorLogin: string;
    action: 'create' | 'update' | 'delete';
    entityType:
      | 'article'
      | 'document'
      | 'directory_collection'
      | 'directory_record'
      | 'calendar_event'
      | 'calendar_meta'
      | 'map_building'
      | 'map_location'
      | 'map_college'
      | 'map_park'
      | 'map_gate'
      | 'map_config'
      | 'admin_user'
      | 'editor_user'
      | 'editor_invite';
    entityId: string;
    summary: string;
  },
) {
  await db.insert(adminAuditLogs).values({
    ...entry,
    createdAt: new Date().toISOString(),
  });
}

const CONTENT_ENTITY_TYPES = [
  'article',
  'document',
  'directory_collection',
  'directory_record',
  'calendar_event',
  'calendar_meta',
  'map_building',
  'map_location',
  'map_college',
  'map_park',
  'map_gate',
  'map_config',
] as const;

export async function listAdminOverviewActivity(runtimeEnv?: AdminRuntimeEnv, contentOnly = false, limit = 25) {
  const db = await getDb(runtimeEnv);
  const query = db.select().from(adminAuditLogs);
  return (contentOnly ? query.where(inArray(adminAuditLogs.entityType, [...CONTENT_ENTITY_TYPES])) : query)
    .orderBy(desc(adminAuditLogs.createdAt), desc(adminAuditLogs.id))
    .limit(limit);
}

export async function getAdminOverview(
  runtimeEnv?: AdminRuntimeEnv,
  options?: { contentOnly?: boolean },
) {
  const db = await getDb(runtimeEnv);
  const contentOnly = Boolean(options?.contentOnly);
  type OverviewCounts = Record<'articles' | 'documents' | 'directories' | 'events' | 'buildings' | 'locations' | 'users', number>;
  const users = contentOnly ? sql`0` : sql`(select count(*) from ${adminUsers})`;
  const [counts, logs] = await Promise.all([
    db.get<OverviewCounts>(sql`select
      (select count(*) from ${articles}) as articles,
      (select count(*) from ${documents}) as documents,
      (select count(*) from ${directoryCollections}) as directories,
      (select count(*) from ${calendarEvents}) as events,
      (select count(*) from ${mapBuildings}) as buildings,
      (select count(*) from ${mapLocations}) as locations,
      ${users} as users`),
    listAdminOverviewActivity(runtimeEnv, contentOnly),
  ]);

  return { counts: counts ?? { articles: 0, documents: 0, directories: 0, events: 0, buildings: 0, locations: 0, users: 0 }, logs };
}

