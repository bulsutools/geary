import { and, eq, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { domainLabels, eligibleTarget, relationshipKinds, type Domain, type ResourceRef } from '#lib/cross-feature';
import { getDb, type DbEnv, type GearyDb } from '#lib/server/db';
import { adminAuditLogs, calendarEvents, crossFeatureRelationships as links, crossFeatureState as state, documents } from '#lib/server/db/schema';
import { invalidatePublicCaches, type CachePurgeEnv } from '#lib/server/cache-purge';
import { ensureDirectoriesSeeded } from '#lib/server/repositories/directories';
import { ensureDocumentsSeeded } from '#lib/server/repositories/documents';
import { readResources, resourceKey, type ReadDb } from './relationship-catalog';
import { issuingOfficeId, mapProcedures, officeDestinations, matchesReview, procedures, reverseWindowIds } from './relationship-pilots';
import type { DocumentIssuingOffice } from '#lib/document-schema';
import type { CalendarEvent } from '#lib/calendar-types';

export type Relationship = typeof links.$inferSelect;
export type WriteDb = Parameters<Parameters<GearyDb['transaction']>[0]>[0];
export type RelationshipEnv = DbEnv & CachePurgeEnv;

export const ownerRef = (row: Relationship): ResourceRef => ({ domain: row.ownerDomain as Domain, id: row.ownerId });
export const targetRef = (row: Relationship): ResourceRef => ({ domain: row.targetDomain as Domain, id: row.targetId });

export async function relationshipsInitialized(db: ReadDb) {
  return (await db.select().from(state).where(eq(state.id, 'initial-pilots')).limit(1)).length > 0;
}

export async function initializeRelationships(db: GearyDb) {
  if (await relationshipsInitialized(db)) return;
  await ensureDocumentsSeeded(db);
  await ensureDirectoriesSeeded(db);
  await db.transaction(async (tx) => {
    if (await relationshipsInitialized(tx)) return;

    const resources = new Map((await readResources(tx)).map((item) => [resourceKey(item), item]));
    const drafts: (typeof links.$inferInsert)[] = [];
    for (const [id, destination] of Object.entries(officeDestinations)) {
      const ownerId = 'bulsu-offices:' + id;
      if (resources.get('directory:' + ownerId)?.campus !== 'Main Campus') continue;
      drafts.push({
        id: crypto.randomUUID(), kind: 'office-location', ownerDomain: 'directory', ownerId,
        targetDomain: 'map', targetId: destination.location ? `${destination.building}::${destination.location}` : destination.building,
      });
    }
    if (resources.has('directory:student-organizations')) {
      drafts.push({
        id: crypto.randomUUID(), kind: 'directory-procedure', ownerDomain: 'directory', ownerId: 'student-organizations',
        targetDomain: 'guide', targetId: 'bulsu-student-organizations-guide', label: 'How to join or start a student organization',
      });
    }
    for (const item of mapProcedures) {
      const ownerId = `${item.building}::${item.location}`;
      if (!resources.has('map:' + ownerId)) continue;
      drafts.push({
        id: crypto.randomUUID(), kind: 'map-procedure', ownerDomain: 'map', ownerId,
        targetDomain: 'guide', targetId: item.slug, section: item.section, label: item.label,
      });
    }
    for (const doc of await tx.select({ slug: documents.slug, office: documents.issuingOfficeJson }).from(documents)) {
      if (!doc.office) continue;
      const office = JSON.parse(doc.office) as DocumentIssuingOffice;
      const id = issuingOfficeId(office);
      if (!id) continue;
      drafts.push({
        id: crypto.randomUUID(), kind: 'issuing-office', ownerDomain: 'document', ownerId: doc.slug,
        targetDomain: 'directory', targetId: 'bulsu-offices:' + id,
        campus: office.campus === 'Main Campus (with loss report at OSAS)' ? 'Main Campus' : office.campus,
      });
    }
    for (const row of await tx.select().from(calendarEvents)) {
      const owner = resources.get('calendar:' + row.id);
      if (!owner || !matchesReview(owner.cycle, row as CalendarEvent)) continue;
      for (const item of procedures[row.id] ?? []) {
        drafts.push({
          id: crypto.randomUUID(), kind: 'event-procedure', ownerDomain: 'calendar', ownerId: row.id,
          targetDomain: 'guide', targetId: item.slug, section: item.heading, label: item.label,
          cycle: owner.cycle, audience: owner.audience, upcoming: reverseWindowIds.has(row.id),
        });
      }
    }
    if (drafts.length) await tx.insert(links).values(drafts).onConflictDoNothing();
    await tx.insert(state).values({ id: 'initial-pilots' });
  });
}

export async function readRelationships(db: ReadDb, refs?: readonly ResourceRef[]) {
  if (!refs) return db.select().from(links);
  if (!refs.length) return [];
  const grouped = new Map<Domain, Set<string>>();
  for (const { domain, id } of refs) {
    if (!grouped.has(domain)) grouped.set(domain, new Set());
    grouped.get(domain)!.add(id);
  }
  const filters = [...grouped].flatMap(([domain, keys]) => {
    const ids = JSON.stringify([...keys]);
    return [
      and(eq(links.ownerDomain, domain), sql`${links.ownerId} in (select value from json_each(${ids}))`),
      and(eq(links.targetDomain, domain), sql`${links.targetId} in (select value from json_each(${ids}))`),
    ];
  });
  return db.select().from(links).where(or(...filters));
}

export function relationshipIssue(row: Relationship, owner?: Awaited<ReturnType<typeof readResources>>[number], target?: Awaited<ReturnType<typeof readResources>>[number]) {
  const kind = relationshipKinds[row.kind as keyof typeof relationshipKinds];
  if (!owner || !target) return 'Missing resource';
  if (!kind || owner.domain !== kind.owner || !eligibleTarget(row.kind as keyof typeof relationshipKinds, target)) return 'Incompatible resources';
  if (row.kind === 'directory-procedure' && owner.id.includes(':')) return 'Select a directory collection';
  if (!owner.available || !target.available) return 'Unavailable resource';
  if (row.section && !target.sections.includes(row.section)) return 'Missing guide section';
  if (row.campus && target.campus && row.campus !== target.campus) return 'Campus mismatch';
  if (row.kind === 'office-location' && (!owner.office || !owner.campus || owner.campus !== target.campus)) return 'Campus mismatch';
  if (owner.domain === 'calendar' && (row.cycle !== owner.cycle || row.audience !== owner.audience)) return 'Calendar applicability changed';
  return '';
}

const refSchema = z.object({ domain: z.enum(Object.keys(domainLabels) as [Domain, ...Domain[]]), id: z.string().min(1).max(300) });
const editSchema = z.object({
  id: z.uuid().optional(), owner: refSchema, target: refSchema,
  kind: z.enum(Object.keys(relationshipKinds) as [keyof typeof relationshipKinds, ...(keyof typeof relationshipKinds)[]]),
  section: z.string().max(250), label: z.string().trim().max(200), upcoming: z.boolean(), review: z.boolean(),
});

export async function saveRelationship(raw: unknown, actorLogin: string, env?: RelationshipEnv) {
  const input = editSchema.parse(raw);
  const db = await getDb(env);
  await initializeRelationships(db);
  await db.transaction(async (tx) => {
    const resources = new Map((await readResources(tx, [input.owner, input.target])).map((item) => [resourceKey(item), item]));
    const owner = resources.get(resourceKey(input.owner));
    const target = resources.get(resourceKey(input.target));
    const row: Relationship = {
      id: input.id ?? crypto.randomUUID(), kind: input.kind,
      ownerDomain: input.owner.domain, ownerId: input.owner.id,
      targetDomain: input.target.domain, targetId: input.target.id,
      section: input.section, label: input.label, review: input.review,
      upcoming: input.kind === 'event-procedure' && Boolean(input.section) && input.upcoming,
      cycle: owner?.cycle ?? '', audience: owner?.audience ?? '',
      campus: input.kind === 'issuing-office' || owner?.domain === 'calendar' ? target?.campus ?? '' : '',
    };
    const issue = relationshipIssue(row, owner, target);
    if (issue) throw new Error(issue);
    const previous = await readRelationships(tx, [input.owner]);
    const duplicate = previous.some((item) => item.id !== input.id && item.ownerId === row.ownerId
      && item.ownerDomain === row.ownerDomain && item.kind === row.kind
      && (['office-location', 'issuing-office'].includes(row.kind)
        || (item.targetId === row.targetId && item.section === row.section)));
    if (duplicate) throw new Error('This resource already has that relationship. Edit the existing relationship instead.');
    if (input.id) {
      const changed = await tx.update(links).set(row).where(and(
        eq(links.id, input.id), eq(links.ownerDomain, owner!.domain), eq(links.ownerId, owner!.id),
      )).returning({ id: links.id });
      if (!changed.length) throw new Error('This relationship has changed or was removed. Reload and try again.');
    } else {
      await tx.insert(links).values(row);
    }
    await tx.insert(adminAuditLogs).values({
      actorLogin, action: input.id ? 'update' : 'create', entityType: 'relationship', entityId: row.id,
      summary: `${relationshipKinds[input.kind].label}: ${owner!.title} → ${target!.title}`,
      createdAt: new Date().toISOString(),
    });
  });
  await invalidatePublicCaches(env);
}

export async function removeRelationship(id: string, owner: ResourceRef, actorLogin: string, env?: RelationshipEnv) {
  const db = await getDb(env);
  await db.transaction(async (tx) => {
    const [removed] = await tx.delete(links).where(and(
      eq(links.id, id), eq(links.ownerDomain, owner.domain), eq(links.ownerId, owner.id),
    )).returning();
    if (!removed) throw new Error('Relationship no longer exists.');
    await tx.insert(adminAuditLogs).values({
      actorLogin, action: 'delete', entityType: 'relationship', entityId: id,
      summary: `Removed ${removed.kind} from ${owner.id}`, createdAt: new Date().toISOString(),
    });
  });
  await invalidatePublicCaches(env);
}
