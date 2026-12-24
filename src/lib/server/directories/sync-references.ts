import { and, eq, like, or } from 'drizzle-orm';
import { guideCardSlots } from '#lib/guide-card-blocks';
import { contextualTarget } from '#lib/resource-links';
import type { DocumentFrontmatter } from '#lib/document-schema';
import type { GearyDb } from '#lib/server/db';
import { directoryEntities, directoryRelationships } from '#lib/server/db/schema';

type WriteDb = Pick<GearyDb, 'select' | 'insert' | 'delete'>;

export function resourceEntityId(href: string) {
  const ref = contextualTarget(href);
  return ref && entityIdFor(ref);
}

function entityIdFor(ref: NonNullable<ReturnType<typeof contextualTarget>>) {
  switch (ref.domain) {
    case 'guide': return 'guide:' + ref.id;
    case 'document': return 'document:' + ref.id;
    case 'calendar': return 'event:' + ref.id;
    case 'map': return (ref.id.includes('::') ? 'location:' : 'building:') + ref.id;
    case 'directory': return (ref.id.includes(':') ? 'record:' : 'collection:') + ref.id;
  }
}

export async function syncGuideReferences(db: WriteDb, slug: string, html: string) {
  const sourceId = 'guide:' + slug;
  await db.delete(directoryRelationships).where(and(eq(directoryRelationships.sourceId, sourceId), like(directoryRelationships.id, 'guide-card:%')));
  for (const { card } of guideCardSlots(html)) {
    const ref = card && contextualTarget(card.href);
    // Cards saved against the former standalone-domain directories point at their standalone entities.
    let targetId: string | undefined;
    if (ref?.domain === 'directory') {
      if (ref.id === 'university-documents' || ref.id.startsWith('university-documents:')) {
        const record = ref.id.slice('university-documents:'.length);
        if (!record) continue;
        targetId = 'document:' + record;
      } else if (ref.id === 'campus-map-directory' || ref.id.startsWith('campus-map-directory:')) {
        const record = ref.id.slice('campus-map-directory:'.length);
        if (!record) continue;
        targetId = record.startsWith('park:') || record.startsWith('gate:') || record.startsWith('walkway:')
          ? record
          : (record.includes('::') ? 'location:' : 'building:') + record;
      } else if (ref.id === 'academic-calendar-ay-2026-2027' || ref.id.startsWith('academic-calendar-ay-2026-2027:')) {
        const record = ref.id.slice('academic-calendar-ay-2026-2027:'.length);
        if (!record) continue;
        targetId = 'event:' + record;
      }
    }
    if (!targetId) targetId = card && resourceEntityId(card.href) && ref ? entityIdFor(ref) : undefined;
    if (ref?.domain === 'directory' && ref.id.includes(':')) {
      const separator = ref.id.indexOf(':');
      const collection = ref.id.slice(0, separator);
      const record = ref.id.slice(separator + 1);
      const [identity] = await db.select().from(directoryEntities).where(and(
        eq(directoryEntities.collectionSlug, collection),
        or(eq(directoryEntities.recordId, record), eq(directoryEntities.id, record)),
      )).limit(1);
      if (identity) targetId = identity.id;
    }
    if (!targetId || targetId === sourceId) continue;
    const [target] = await db.select().from(directoryEntities).where(eq(directoryEntities.id, targetId)).limit(1);
    if (!target) continue;
    await db.insert(directoryRelationships).values({
      id: 'guide-card:' + slug + ':' + targetId, kind: 'references', sourceId, targetId,
      label: card?.label ?? '', section: card ? contextualTarget(card.href)?.section ?? '' : '',
    }).onConflictDoNothing();
  }
}

export async function syncDocumentIssuer(db: WriteDb, document: DocumentFrontmatter) {
  const sourceId = 'document:' + document.slug;
  const officeId = document.issuingOffice?.directoryRecordId;
  // Legacy issuer role tokens retain their migrated relationship until explicitly replaced.
  if (!officeId && document.issuingOffice?.id) return;
  if (officeId) {
    const [target] = await db.select().from(directoryEntities).where(eq(directoryEntities.id, 'record:satellite-campus-offices:' + officeId));
    if (!target) throw new Error('The issuing office is unavailable. Choose an existing directory office.');
  }
  await db.delete(directoryRelationships).where(and(eq(directoryRelationships.sourceId, sourceId), eq(directoryRelationships.kind, 'issued-by')));
  if (officeId) await db.insert(directoryRelationships).values({
    id: 'issuer:' + document.slug, kind: 'issued-by', sourceId, targetId: 'record:satellite-campus-offices:' + officeId,
  });
}
