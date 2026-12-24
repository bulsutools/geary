import { eq, inArray, like, or } from 'drizzle-orm';
import { getDb, type DbEnv, type GearyDb } from '#lib/server/db';
import { calendarEvents, directoryRecords, directoryRelationships } from '#lib/server/db/schema';
import {
  allDirectoryEntities,
  loadDirectoryEntitiesByIds,
  type CanonicalEntitySummary,
} from './entity-catalog';
import type { ResourceAction } from '#lib/resource-links';
import { resolveReferenceTarget } from './acre';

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

type RelationshipEdge = { kind: string; sourceId: string; targetId: string };
type LocatedAtEdge = { sourceId: string; targetId: string };

function edgeKey(edge: RelationshipEdge) {
  return edge.kind + '\0' + edge.sourceId + '\0' + edge.targetId;
}

function mergeEdges(edges: RelationshipEdge[], extra: readonly RelationshipEdge[]) {
  const seen = new Set(edges.map(edgeKey));
  for (const edge of extra) {
    const key = edgeKey(edge);
    if (seen.has(key)) continue;
    seen.add(key);
    edges.push(edge);
  }
}

async function loadLocatedAtEdges(db: GearyDb): Promise<LocatedAtEdge[]> {
  return db
    .select({ sourceId: directoryRelationships.sourceId, targetId: directoryRelationships.targetId })
    .from(directoryRelationships)
    .where(eq(directoryRelationships.kind, 'located-at'));
}

async function loadEdgesTouching(db: GearyDb, ids: readonly string[]): Promise<RelationshipEdge[]> {
  const edges: RelationshipEdge[] = [];
  for (let i = 0; i < ids.length; i += 200) {
    const chunk = ids.slice(i, i + 200);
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
  return edges;
}

function pairedPresentationIds(ownerIds: readonly string[], locatedAt: readonly LocatedAtEdge[]) {
  const owners = new Set(ownerIds);
  const paired = new Set<string>();
  for (const edge of locatedAt) {
    if (owners.has(edge.sourceId)) paired.add(edge.targetId);
    if (owners.has(edge.targetId)) paired.add(edge.sourceId);
  }
  for (const id of owners) paired.delete(id);
  return Array.from(paired);
}

function buildRelationshipMap(
  edges: ReadonlyArray<RelationshipEdge>,
  entities: readonly CanonicalEntitySummary[],
  months: Map<string, string>,
  officeLocationEdges?: ReadonlyArray<LocatedAtEdge>,
): Record<string, ResourceAction[]> {
  const byId = new Map<string, CanonicalEntitySummary>();
  for (const entity of entities) {
    if (entity.available) byId.set(entity.id, entity);
  }

  // O(1) lookup for office -> place instead of O(N^2) edges.find().
  const locationByOffice = new Map<string, string>();
  const officesByPlace = new Map<string, string[]>();
  const locatedAt = officeLocationEdges ?? edges.filter((relation) => relation.kind === 'located-at');
  for (const relation of locatedAt) {
    if (!locationByOffice.has(relation.sourceId)) {
      locationByOffice.set(relation.sourceId, relation.targetId);
    }
    const offices = officesByPlace.get(relation.targetId) ?? [];
    if (!offices.includes(relation.sourceId)) offices.push(relation.sourceId);
    officesByPlace.set(relation.targetId, offices);
  }

  function uniqueOfficeAt(placeId: string) {
    const offices = officesByPlace.get(placeId);
    if (offices?.length !== 1) return;
    const officeId = offices[0]!;
    if (!byId.has(officeId) || !byId.has(placeId)) return;
    return officeId;
  }

  const result: Record<string, ResourceAction[]> = {};
  const seenByOwner = new Map<string, Set<string>>();

  function addResolved(owner: string, targetId: string) {
    if (owner === targetId || !byId.has(owner)) return;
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

  function add(owner: string, targetId: string) {
    const officeAtPlace = uniqueOfficeAt(targetId);
    const placeOfOffice = locationByOffice.get(targetId);
    const shown =
      officeAtPlace && owner !== officeAtPlace && owner !== targetId ? officeAtPlace : targetId;
    addResolved(owner, shown);
    if (officeAtPlace && owner !== officeAtPlace && owner !== targetId) {
      addResolved(officeAtPlace, owner);
    }
    if (placeOfOffice && byId.has(placeOfOffice) && owner !== targetId && owner !== placeOfOffice) {
      addResolved(placeOfOffice, owner);
    }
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

  for (const actions of Object.values(result)) {
    actions.sort((a, b) => a.destination.localeCompare(b.destination) || a.label.localeCompare(b.label) || a.href.localeCompare(b.href));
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
  const [edges, officeLocationEdges] = await Promise.all([
    loadEdgesTouching(db, uniqueOwners),
    loadLocatedAtEdges(db),
  ]);
  const pairedIds = pairedPresentationIds(uniqueOwners, officeLocationEdges);
  if (pairedIds.length > 0) mergeEdges(edges, await loadEdgesTouching(db, pairedIds));

  if (edges.length === 0) return {};

  const entityIds = new Set<string>(uniqueOwners);
  for (const edge of edges) {
    if (edge.kind === 'contained-in') continue;
    entityIds.add(edge.sourceId);
    entityIds.add(edge.targetId);
  }
  for (const edge of officeLocationEdges) {
    entityIds.add(edge.sourceId);
    entityIds.add(edge.targetId);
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

function sortActions(actions: ResourceAction[]) {
  actions.sort((a, b) => a.destination.localeCompare(b.destination) || a.label.localeCompare(b.label) || a.href.localeCompare(b.href));
  return actions;
}

/** Resolve stored document hrefs to the same public destinations Related Resources uses. */
export async function loadPublicActionsForHrefs(
  ownerId: string,
  hrefs: readonly string[],
  env?: DbEnv,
  existingDb?: GearyDb,
): Promise<ResourceAction[]> {
  if (hrefs.length === 0) return [];
  const db = existingDb ?? (await getDb(env));
  const targetIds = new Set<string>();
  for (const href of hrefs) {
    const resolved = await resolveReferenceTarget(db, href);
    if (resolved.targetId && resolved.targetId !== ownerId) targetIds.add(resolved.targetId);
  }
  if (targetIds.size === 0) return [];

  const officeLocationEdges = await loadLocatedAtEdges(db);
  const locationByOffice = new Map<string, string>();
  const officesByPlace = new Map<string, string[]>();
  for (const edge of officeLocationEdges) {
    if (!locationByOffice.has(edge.sourceId)) locationByOffice.set(edge.sourceId, edge.targetId);
    const offices = officesByPlace.get(edge.targetId) ?? [];
    if (!offices.includes(edge.sourceId)) offices.push(edge.sourceId);
    officesByPlace.set(edge.targetId, offices);
  }

  const entityIds = new Set<string>([ownerId, ...targetIds]);
  for (const targetId of targetIds) {
    const place = locationByOffice.get(targetId);
    if (place) entityIds.add(place);
    for (const officeId of officesByPlace.get(targetId) ?? []) entityIds.add(officeId);
  }
  const entities = await loadDirectoryEntitiesByIds(Array.from(entityIds), env, db);
  const byId = new Map(entities.filter((entity) => entity.available).map((entity) => [entity.id, entity]));
  if (!byId.has(ownerId)) return [];

  const eventIds = entities.filter((entity) => entity.kind === 'event').map((entity) => entity.record_id);
  const eventRows = eventIds.length > 0
    ? await db.select({ id: calendarEvents.id, month: calendarEvents.month }).from(calendarEvents).where(inArray(calendarEvents.id, eventIds))
    : [];
  const months = new Map(eventRows.map((event) => [event.id, event.month]));

  const actions: ResourceAction[] = [];
  const seen = new Set<string>();
  for (const targetId of targetIds) {
    const offices = officesByPlace.get(targetId);
    const officeAtPlace = offices?.length === 1 && byId.has(offices[0]!) && byId.has(targetId) ? offices[0] : undefined;
    const shown = officeAtPlace && ownerId !== officeAtPlace && ownerId !== targetId ? officeAtPlace : targetId;
    const target = byId.get(shown);
    if (!target) continue;
    const action = entityAction(target, months);
    if (seen.has(action.href)) continue;
    seen.add(action.href);
    actions.push(action);
  }
  return sortActions(actions);
}

export function mergeRelatedActions(primary: readonly ResourceAction[], extra: readonly ResourceAction[]) {
  const merged = new Map<string, ResourceAction>();
  for (const action of primary) merged.set(action.href, action);
  for (const action of extra) if (!merged.has(action.href)) merged.set(action.href, action);
  return sortActions([...merged.values()]);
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

  const officeLocationEdges = await loadLocatedAtEdges(db);
  const issuedByOfficeEdges =
    prefix === 'location:' || prefix === 'building:'
      ? await db
          .select({
            kind: directoryRelationships.kind,
            sourceId: directoryRelationships.sourceId,
            targetId: directoryRelationships.targetId,
          })
          .from(directoryRelationships)
          .where(eq(directoryRelationships.kind, 'issued-by'))
      : [];

  const allEdges = [...edges];
  mergeEdges(allEdges, issuedByOfficeEdges);
  if (prefix === 'location:' || prefix === 'building:') {
    const pairedOffices = officeLocationEdges
      .filter((edge) => edge.targetId.startsWith(prefix))
      .map((edge) => edge.sourceId);
    if (pairedOffices.length > 0) mergeEdges(allEdges, await loadEdgesTouching(db, pairedOffices));
  }
  if (allEdges.length === 0) return {};

  const entityIds = new Set<string>();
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

  const fullMap = buildRelationshipMap(allEdges, entities, months, officeLocationEdges);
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
