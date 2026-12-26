import { and, eq } from 'drizzle-orm';
import { contextualTarget } from '#lib/resource-links';
import type { DocumentFrontmatter } from '#lib/document-schema';
import type { GearyDb } from '#lib/server/db';
import { directoryEntities, directoryRelationships } from '#lib/server/db/schema';

type WriteDb = Pick<GearyDb, 'select' | 'insert' | 'delete' | 'update'>;

export const pendingAcreRebuild = 'acre-rebuild-pending';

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

export async function syncGuideReferences(db: WriteDb, slug: string, _html: string) {
  const { indexResource } = await import('./acre');
  await indexResource(db, 'guide:' + slug);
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

export async function syncDocumentReferences(db: WriteDb, slug: string) {
  const { indexResource } = await import('./acre');
  await indexResource(db, 'document:' + slug);
}
