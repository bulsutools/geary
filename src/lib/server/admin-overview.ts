import { count, min, sql } from 'drizzle-orm';
import { overviewDate, upcomingOverviewEvents } from '#lib/admin-overview';
import { contributionStatuses } from '#lib/contribution-review';
import type { CalendarEvent } from '#lib/calendar-types';
import { getDb, type DbEnv } from '#lib/server/db';
import {
  articles, calendarEvents, contributions, documents, directoryCollections,
  directoryRecords, directoryRelationships, mapLocations,
} from '#lib/server/db/schema';
import { listAdminOverviewActivity } from '#lib/server/repositories/admin';
import { listUnresolvedLegacyRelationships } from '#lib/server/directories/relationships';
import { loadResourceHealth } from '#lib/server/resource-health';
import { logServerError } from '#lib/server/log';

async function available<T>(read: Promise<T>, module: string): Promise<T | null> {
  try {
    return await read;
  } catch (err) {
    logServerError(err, { scope: 'admin-overview', detail: { module } });
    return null;
  }
}

export async function loadOverviewContent(env: DbEnv | undefined, now: Date) {
  const db = await getDb(env);
  const [guides, docs, collections, health] = await Promise.all([
    db.select({ slug: articles.slug, title: articles.title }).from(articles),
    db.select({ slug: documents.slug, title: documents.name }).from(documents),
    db.select({ slug: directoryCollections.slug, title: directoryCollections.title }).from(directoryCollections),
    loadResourceHealth(env, now),
  ]);

  return {
    health,
    titles: {
      article: new Map(guides.map((row) => [row.slug, row.title])),
      document: new Map(docs.map((row) => [row.slug, row.title])),
      directory_collection: new Map(collections.map((row) => [row.slug, row.title])),
    },
  };
}

function activityDomain(kind: string) {
  if (kind === 'article' || kind === 'article_category') return { label: 'Student guides', href: '/admin/articles' };
  if (kind === 'document') return { label: 'Documents', href: '/admin/documents' };
  if (kind.startsWith('directory_')) return { label: 'Directories', href: '/admin/directories' };
  if (kind.startsWith('map_')) return { label: 'Campus map', href: '/admin/map' };
  if (kind.startsWith('calendar_')) return { label: 'Calendar', href: '/admin/calendar' };
  if (kind === 'contribution') return { label: 'Contributions', href: '/admin/contributions' };
  if (/^(admin_user|editor_user|editor_invite)$/.test(kind)) return { label: 'Users', href: '/admin/users' };
  return { label: 'Administration', href: null };
}

export async function loadAdminWorkspaceOverview(env: DbEnv | undefined, isAdmin: boolean) {
  const now = new Date();
  const today = overviewDate(now);
  const db = await getDb(env);
  const [content, inventory, eventRows, inbox, integrations, logs] = await Promise.all([
    available(loadOverviewContent(env, now), 'freshness'),
    available(db.get<{ directoryEntries: number; locations: number }>(sql`select
      (select count(*) from ${directoryRecords} join ${directoryCollections}
       on ${directoryCollections.slug} = ${directoryRecords.directorySlug}
       where ${directoryCollections.recordType} = 'record') as directoryEntries,
      (select count(*) from ${mapLocations}) as locations`), 'inventory'),
    available(db.select().from(calendarEvents), 'calendar'),
    available(db.select({ status: contributions.status, count: count(), oldest: min(contributions.createdAt) })
      .from(contributions).groupBy(contributions.status), 'contributions'),
    available(Promise.all([
      db.get<{ relationships: number; linked: number }>(sql`select
        (select count(*) from ${directoryRelationships}) as relationships,
        (select count(*) from (
          select ${directoryRelationships.sourceId} from ${directoryRelationships}
          union select ${directoryRelationships.targetId} from ${directoryRelationships}
        )) as linked`),
      listUnresolvedLegacyRelationships(env),
    ]).then(([counts, unresolved]) => ({ ...counts, unresolved: unresolved.length })), 'integrations'),
    available(listAdminOverviewActivity(env, !isAdmin, 8), 'activity'),
  ]);

  const calendarById = new Map(eventRows?.map((event) => [event.id, event.title]));
  const activity = logs?.map((log) => {
    const domain = activityDomain(log.entityType);
    const titles = content?.titles[log.entityType as keyof NonNullable<typeof content>['titles']];
    const title = log.entityType === 'calendar_event' ? calendarById.get(log.entityId) : titles?.get(log.entityId);
    let href = domain.href;
    if (title && href && log.action !== 'delete') {
      href += log.entityType === 'calendar_event'
        ? '?' + new URLSearchParams({ event: log.entityId })
        : '/' + encodeURIComponent(log.entityId);
    }
    return { id: log.id, title: title ?? log.summary, domain: domain.label, href, action: log.action, actor: log.actorLogin, date: log.createdAt };
  }) ?? null;

  const health = content?.health;
  return {
    isAdmin,
    today,
    health: health ? {
      average: health.average,
      scored: health.scored,
      unverified: health.unverified,
      static: health.static,
      approaching: health.approaching,
      overdue: health.overdue,
      critical: health.critical,
      outdated: health.outdated,
      expired: health.expired,
      flagged: health.flagged,
      byType: health.byType,
    } : null,
    inventory: {
      guides: content ? health?.byType.find((row) => row.type === 'guide')?.total ?? null : null,
      documents: content ? health?.byType.find((row) => row.type === 'document')?.total ?? null : null,
      directoryEntries: inventory?.directoryEntries ?? null,
      locations: inventory?.locations ?? null,
      events: eventRows?.length ?? null,
    },
    upcoming: eventRows ? upcomingOverviewEvents(eventRows as CalendarEvent[], today) : null,
    contributions: inbox && contributionStatuses.map((status) => ({
      status,
      count: inbox.find((row) => row.status === status)?.count ?? 0,
      oldest: inbox.find((row) => row.status === status)?.oldest ?? null,
    })),
    integrations,
    activity,
  };
}
