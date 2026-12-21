import { eq, inArray } from 'drizzle-orm';
import { getDb, type DbEnv } from '#lib/server/db';
import { calendarEvents, directoryRecords, directoryRelationships } from '#lib/server/db/schema';
import { allDirectoryEntities, type CanonicalEntitySummary } from './entity-catalog';
import type { ResourceAction } from '#lib/resource-links';

export async function publicDirectoryRelationships(env?: DbEnv) {
  const db = await getDb(env);
  const [entities, edges, events] = await Promise.all([
    allDirectoryEntities(env), db.select().from(directoryRelationships),
    db.select({ id: calendarEvents.id, month: calendarEvents.month }).from(calendarEvents).where(eq(calendarEvents.lifecycle, 'active')),
  ]);
  const byId = new Map(entities.filter((entity) => entity.available).map((entity) => [entity.id, entity]));
  const months = new Map(events.map((event) => [event.id, event.month]));
  const result: Record<string, ResourceAction[]> = {};
  function action(entity: CanonicalEntitySummary): ResourceAction {
    switch (entity.kind) {
      case 'guide': return { href: '/guides/' + encodeURIComponent(entity.record_id), label: entity.name, destination: 'guide' };
      case 'document': return { href: '/documents/' + encodeURIComponent(entity.record_id), label: entity.name, destination: 'document' };
      case 'event': return { href: '/calendar?' + new URLSearchParams({ event: entity.record_id, month: months.get(entity.record_id) ?? '' }), label: entity.name, destination: 'calendar' };
      case 'building': return { href: '/map?' + new URLSearchParams({ building: entity.record_id }), label: entity.name, destination: 'map' };
      case 'location':
      case 'college': {
        const [building, location] = entity.record_id.split('::');
        return { href: '/map?' + new URLSearchParams({ building: building!, location: location! }), label: entity.name, destination: 'map' };
      }
      default: {
        const collection = entity.collection_slug!;
        const recordId = entity.kind === 'record' ? entity.record_id.slice(collection.length + 1) : entity.kind + ':' + entity.record_id;
        return { href: '/directories/' + collection + (entity.record_id === 'collection:' + collection ? '' : '?' + new URLSearchParams({ record: recordId })), label: entity.name, destination: 'directory' };
      }
    }
  }
  function add(owner: string, targetId: string) {
    if (!byId.has(owner)) return;
    const target = byId.get(targetId);
    if (!target) return;
    const next = action(target);
    if (!(result[owner] ?? []).some((item) => item.href === next.href)) (result[owner] ??= []).push(next);
  }
  for (const edge of edges) {
    if (edge.kind === 'contained-in') continue;
    add(edge.sourceId, edge.targetId);
    add(edge.targetId, edge.sourceId);
    if (edge.kind === 'issued-by') {
      const location = edges.find((relation) => relation.kind === 'located-at' && relation.sourceId === edge.targetId)?.targetId;
      if (location) add(location, edge.sourceId);
    }
  }
  return result;
}

export type LocationOfficeContact = {
  officeId: string;
  officeName: string;
  campus?: string;
  phone?: string;
  emails: string[];
};

export async function loadLocationOfficeContacts(env?: DbEnv): Promise<Record<string, LocationOfficeContact[]>> {
  const db = await getDb(env);
  const [edges, officeRows] = await Promise.all([
    db.select({ sourceId: directoryRelationships.sourceId, targetId: directoryRelationships.targetId })
      .from(directoryRelationships)
      .where(eq(directoryRelationships.kind, 'located-at')),
    db.select({ id: directoryRecords.id, directorySlug: directoryRecords.directorySlug, dataJson: directoryRecords.dataJson })
      .from(directoryRecords)
      .where(inArray(directoryRecords.directorySlug, ['satellite-campus-offices', 'bulsu-offices'])),
  ]);
  const officesById = new Map<string, LocationOfficeContact>();
  for (const row of officeRows) {
    try {
      const data = JSON.parse(row.dataJson) as {
        id?: string; name?: string; campus?: string; phone?: string; emails?: string[]; status?: string;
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
  for (const edge of edges) {
    const contact = officesById.get(edge.sourceId);
    if (!contact) continue;
    if (!(result[edge.targetId] ?? []).some((item) => item.officeId === contact.officeId)) {
      (result[edge.targetId] ??= []).push(contact);
    }
  }
  return result;
}
