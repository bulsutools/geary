import { eq, inArray, like, or } from 'drizzle-orm';
import { getDb, type DbEnv, type GearyDb } from '#lib/server/db';
import { calendarEvents, directoryRecords, directoryRelationships } from '#lib/server/db/schema';
import {
  allDirectoryEntities,
  loadDirectoryEntitiesByIds,
  type CanonicalEntitySummary,
} from './entity-catalog';
import type { ResourceAction } from '#lib/resource-links';

function entityAction(entity: CanonicalEntitySummary, months: Map<string, string>): ResourceAction {
  switch (entity.kind) {
    case 'guide':
      return { href: '/guides/' + encodeURIComponent(entity.record_id), label: entity.name, destination: 'guide' };
    case 'document':
      return { href: '/documents/' + encodeURIComponent(entity.record_id), label: entity.name, destination: 'document' };
    case 'event':
      return {
        href: '/calendar?' + new URLSearchParams({ event: entity.record_id, month: months.get(entity.record_id) ?? '' }),
        label: entity.name,
        destination: 'calendar',
      };
    case 'building':
      return { href: '/map?' + new URLSearchParams({ building: entity.record_id }), label: entity.name, destination: 'map' };
    case 'location':
    case 'college': {
      const [building, location] = entity.record_id.split('::');
      return {
        href: '/map?' + new URLSearchParams({ building: building!, location: location! }),
        label: entity.name,
        destination: 'map',
      };
    }
    case 'park':
    case 'gate':
    case 'walkway':
      return { href: '/map', label: entity.name, destination: 'map' };
    default: {
      const collection = entity.collection_slug!;
      const recordId =
        entity.kind === 'record' ? entity.record_id.slice(collection.length + 1) : entity.kind + ':' + entity.record_id;
      return {
        href:
          '/directories/' +
          collection +
          (entity.record_id === 'collection:' + collection ? '' : '?' + new URLSearchParams({ record: recordId })),
        label: entity.name,
        destination: 'directory',
      };
    }
  }
}

function buildRelationshipMap(
  edges: ReadonlyArray<{ kind: string; sourceId: string; targetId: string }>,
  entities: readonly CanonicalEntitySummary[],
  months: Map<string, string>,
  officeLocationEdges?: ReadonlyArray<{ sourceId: string; targetId: string }>,
): Record<string, ResourceAction[]> {
  const byId = new Map<string, CanonicalEntitySummary>();
  for (const entity of entities) {
    if (entity.available) byId.set(entity.id, entity);
  }

  // O(1) lookup for office -> location instead of O(N^2) edges.find().
  const locationByOffice = new Map<string, string>();
  if (officeLocationEdges) {
    for (const relation of officeLocationEdges) {
      if (!locationByOffice.has(relation.sourceId)) {
        locationByOffice.set(relation.sourceId, relation.targetId);
      }
    }
  } else {
    for (const relation of edges) {
      if (relation.kind !== 'located-at') continue;
      if (!locationByOffice.has(relation.sourceId)) {
        locationByOffice.set(relation.sourceId, relation.targetId);
      }
    }
  }

  const result: Record<string, ResourceAction[]> = {};
  const seenByOwner = new Map<string, Set<string>>();

  function add(owner: string, targetId: string) {
    if (!byId.has(owner)) return;
    const target = byId.get(targetId);
    if (!target) return;
    const next = entityAction(target, months);
    let seen = seenByOwner.get(owner);
    if (!seen) {
      seen = new Set<string>();
      seenByOwner.set(owner, seen);
    }
    if (seen.has(next.href)) return;
    seen.add(next.href);
    (result[owner] ??= []).push(next);
  }

  for (const edge of edges) {
    if (edge.kind === 'contained-in') continue;
    add(edge.sourceId, edge.targetId);
    add(edge.targetId, edge.sourceId);
    if (edge.kind === 'issued-by') {
      const location = locationByOffice.get(edge.targetId);
      if (location) add(location, edge.sourceId);
    }
  }

  return result;
}

export async function publicDirectoryRelationships(env?: DbEnv, existingDb?: GearyDb) {
  const db = existingDb ?? (await getDb(env));
  const [entities, edges, events] = await Promise.all([
    allDirectoryEntities(env, db),
    db
      .select({
        kind: directoryRelationships.kind,
        sourceId: directoryRelationships.sourceId,
        targetId: directoryRelationships.targetId,
      })
      .from(directoryRelationships),
    db
      .select({ id: calendarEvents.id, month: calendarEvents.month })
      .from(calendarEvents)
      .where(eq(calendarEvents.lifecycle, 'active')),
  ]);
  const months = new Map(events.map((event) => [event.id, event.month]));
  return buildRelationshipMap(edges, entities, months);
}

/**
 * Load public relationships scoped to a specific set of canonical entity IDs.
 * Avoids scanning the entire directory_entities catalog on single-entity views.
 */
export async function loadPublicRelationshipsForEntities(
  ownerIds: readonly string[],
  env?: DbEnv,
  existingDb?: GearyDb,
): Promise<Record<string, ResourceAction[]>> {
  if (ownerIds.length === 0) return {};
  const db = existingDb ?? (await getDb(env));
  const uniqueOwners = Array.from(new Set(ownerIds));
  const edges: Array<{ kind: string; sourceId: string; targetId: string }> = [];

  for (let i = 0; i < uniqueOwners.length; i += 200) {
    const chunk = uniqueOwners.slice(i, i + 200);
    const rows = await db
      .select({
        kind: directoryRelationships.kind,
        sourceId: directoryRelationships.sourceId,
        targetId: directoryRelationships.targetId,
      })
      .from(directoryRelationships)
      .where(or(inArray(directoryRelationships.sourceId, chunk), inArray(directoryRelationships.targetId, chunk)));
    edges.push(...rows);
  }

  if (edges.length === 0) return {};

  const entityIds = new Set<string>(uniqueOwners);
  const officeIds = new Set<string>();
  for (const edge of edges) {
    if (edge.kind === 'contained-in') continue;
    entityIds.add(edge.sourceId);
    entityIds.add(edge.targetId);
    if (edge.kind === 'issued-by') officeIds.add(edge.targetId);
  }

  const officeList = Array.from(officeIds);
  const [entities, officeLocationEdges] = await Promise.all([
    loadDirectoryEntitiesByIds(Array.from(entityIds), env, db),
    officeList.length > 0
      ? db
          .select({ sourceId: directoryRelationships.sourceId, targetId: directoryRelationships.targetId })
          .from(directoryRelationships)
          .where(eq(directoryRelationships.kind, 'located-at'))
      : Promise.resolve([]),
  ]);

  const eventIds = entities.filter((e) => e.kind === 'event').map((e) => e.record_id);
  const eventRows =
    eventIds.length > 0
      ? await db
          .select({ id: calendarEvents.id, month: calendarEvents.month })
          .from(calendarEvents)
          .where(inArray(calendarEvents.id, eventIds))
      : [];
  const months = new Map(eventRows.map((event) => [event.id, event.month]));

  const fullMap = buildRelationshipMap(edges, entities, months, officeLocationEdges);
  const scoped: Record<string, ResourceAction[]> = {};
  for (const id of uniqueOwners) {
    if (fullMap[id]?.length) scoped[id] = fullMap[id];
  }
  return scoped;
}

export async function loadPublicRelationshipsForEntity(
  entityId: string,
  env?: DbEnv,
  existingDb?: GearyDb,
): Promise<ResourceAction[]> {
  const map = await loadPublicRelationshipsForEntities([entityId], env, existingDb);
  return map[entityId] ?? [];
}

/**
 * Load public relationships where either endpoint starts with `prefix` (e.g. `'event:'`, `'location:'`).
 * Avoids scanning the entire 900+ row directory_entities catalog on /calendar and /map.
 */
export async function loadPublicRelationshipsByPrefix(
  prefix: string,
  env?: DbEnv,
  existingDb?: GearyDb,
): Promise<Record<string, ResourceAction[]>> {
  const db = existingDb ?? (await getDb(env));
  const pattern = `${prefix}%`;
  const edges = await db
    .select({
      kind: directoryRelationships.kind,
      sourceId: directoryRelationships.sourceId,
      targetId: directoryRelationships.targetId,
    })
    .from(directoryRelationships)
    .where(or(like(directoryRelationships.sourceId, pattern), like(directoryRelationships.targetId, pattern)));

  const issuedByOfficeEdges =
    prefix === 'location:'
      ? await db
          .select({
            kind: directoryRelationships.kind,
            sourceId: directoryRelationships.sourceId,
            targetId: directoryRelationships.targetId,
          })
          .from(directoryRelationships)
          .where(eq(directoryRelationships.kind, 'issued-by'))
      : [];

  const allEdges = [...edges, ...issuedByOfficeEdges];
  if (allEdges.length === 0) return {};

  const entityIds = new Set<string>();
  const officeLocationEdges =
    issuedByOfficeEdges.length > 0
      ? await db
          .select({ sourceId: directoryRelationships.sourceId, targetId: directoryRelationships.targetId })
          .from(directoryRelationships)
          .where(eq(directoryRelationships.kind, 'located-at'))
      : [];

  for (const edge of allEdges) {
    if (edge.kind === 'contained-in') continue;
    entityIds.add(edge.sourceId);
    entityIds.add(edge.targetId);
  }
  for (const loc of officeLocationEdges) {
    entityIds.add(loc.sourceId);
    entityIds.add(loc.targetId);
  }

  const entities = await loadDirectoryEntitiesByIds(Array.from(entityIds), env, db);
  const eventIds = entities.filter((e) => e.kind === 'event').map((e) => e.record_id);
  const eventRows =
    eventIds.length > 0
      ? await db
          .select({ id: calendarEvents.id, month: calendarEvents.month })
          .from(calendarEvents)
          .where(inArray(calendarEvents.id, eventIds))
      : [];
  const months = new Map(eventRows.map((event) => [event.id, event.month]));

  const fullMap = buildRelationshipMap(
    allEdges,
    entities,
    months,
    officeLocationEdges.length > 0 ? officeLocationEdges : undefined,
  );
  const scoped: Record<string, ResourceAction[]> = {};
  for (const [key, actions] of Object.entries(fullMap)) {
    if (key.startsWith(prefix)) scoped[key] = actions;
  }
  return scoped;
}

export type LocationOfficeContact = {
  officeId: string;
  officeName: string;
  campus?: string;
  phone?: string;
  emails: string[];
};

export async function loadLocationOfficeContacts(
  env?: DbEnv,
  existingDb?: GearyDb,
): Promise<Record<string, LocationOfficeContact[]>> {
  const db = existingDb ?? (await getDb(env));
  const [edges, officeRows] = await Promise.all([
    db
      .select({ sourceId: directoryRelationships.sourceId, targetId: directoryRelationships.targetId })
      .from(directoryRelationships)
      .where(eq(directoryRelationships.kind, 'located-at')),
    db
      .select({ id: directoryRecords.id, directorySlug: directoryRecords.directorySlug, dataJson: directoryRecords.dataJson })
      .from(directoryRecords)
      .where(inArray(directoryRecords.directorySlug, ['satellite-campus-offices', 'bulsu-offices'])),
  ]);
  const officesById = new Map<string, LocationOfficeContact>();
  for (const row of officeRows) {
    try {
      const data = JSON.parse(row.dataJson) as {
        id?: string;
        name?: string;
        campus?: string;
        phone?: string;
        emails?: string[];
        status?: string;
      };
      if (data.status === 'inactive' || !data.name) continue;
      const officeId = data.id ?? row.id;
      officesById.set(`record:${row.directorySlug}:${row.id}`, {
        officeId,
        officeName: data.name,
        campus: data.campus,
        phone: data.phone || undefined,
        emails: Array.isArray(data.emails) ? data.emails : [],
      });
    } catch {
      // Skip malformed legacy JSON records.
    }
  }
  const result: Record<string, LocationOfficeContact[]> = {};
  const seenByTarget = new Map<string, Set<string>>();
  for (const edge of edges) {
    const contact = officesById.get(edge.sourceId);
    if (!contact) continue;
    let seen = seenByTarget.get(edge.targetId);
    if (!seen) {
      seen = new Set<string>();
      seenByTarget.set(edge.targetId, seen);
    }
    if (seen.has(contact.officeId)) continue;
    seen.add(contact.officeId);
    (result[edge.targetId] ??= []).push(contact);
  }
  return result;
}
