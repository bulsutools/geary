import { and, eq, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { getDb, type DbEnv } from '#lib/server/db';
import { directoryEntities, directoryRelationships, adminAuditLogs, documents, directoryRecords } from '#lib/server/db/schema';
import { invalidatePublicCaches, type CachePurgeEnv } from '#lib/server/cache-purge';

const relationshipSchema = z.object({
  kind: z.enum(['located-at', 'issued-by', 'contained-in', 'organized-by', 'requires', 'references']),
  sourceId: z.string().min(1),
  targetId: z.string().min(1),
  section: z.string().trim().max(200).default(''),
  label: z.string().trim().max(200).default(''),
});
export type DirectoryRelationshipInput = z.input<typeof relationshipSchema>;

const allowedPairs: Record<string, readonly string[]> = {
  'located-at': ['record:building', 'record:location'],
  'issued-by': ['document:record'],
  'contained-in': ['location:building', 'college:building'],
  'organized-by': ['event:record'],
  requires: ['event:document', 'document:document'],
};

export async function listDirectoryRelationships(entityId: string, env?: DbEnv) {
  const db = await getDb(env);
  return db.select().from(directoryRelationships).where(or(
    eq(directoryRelationships.sourceId, entityId),
    eq(directoryRelationships.targetId, entityId),
  ));
}

export async function saveDirectoryRelationship(raw: DirectoryRelationshipInput, actor: string, env?: DbEnv & CachePurgeEnv) {
  const input = relationshipSchema.parse(raw);
  if (input.sourceId === input.targetId) throw new Error('Choose a different related record.');
  if (input.kind === 'contained-in') throw new Error('Change the parent through the location editor.');
  const db = await getDb(env);
  const pair = await db.select().from(directoryEntities).where(or(
    eq(directoryEntities.id, input.sourceId), eq(directoryEntities.id, input.targetId),
  ));
  const source = pair.find((entity) => entity.id === input.sourceId);
  const target = pair.find((entity) => entity.id === input.targetId);
  if (!source || !target) throw new Error('One of these records is unavailable.');
  if (allowedPairs[input.kind] && !allowedPairs[input.kind]!.includes(`${source.kind}:${target.kind}`)) {
    throw new Error('This relationship does not support these record types.');
  }
  if (input.kind === 'issued-by' || input.kind === 'located-at') {
    const office = input.kind === 'issued-by' ? target : source;
    if (office.collectionSlug !== 'satellite-campus-offices') throw new Error('Choose a Satellite Campus Offices record.');
  }
  await db.transaction(async (tx) => {
    if (input.kind === 'located-at' || input.kind === 'issued-by') {
      await tx.delete(directoryRelationships).where(and(
        eq(directoryRelationships.sourceId, input.sourceId), eq(directoryRelationships.kind, input.kind),
      ));
    }
    await tx.insert(directoryRelationships).values({ id: crypto.randomUUID(), ...input })
      .onConflictDoNothing();
    if (input.kind === 'issued-by') {
      const [office] = await tx.select().from(directoryRecords).where(eq(directoryRecords.id, target.recordId));
      if (!office) throw new Error('Office unavailable.');
      const record = JSON.parse(office.dataJson) as { id: string; name: string };
      await tx.update(documents).set({
        issuingOfficeJson: sql`json_set(coalesce(${documents.issuingOfficeJson},'{}'),'$.directoryRecordId',${record.id},'$.name',${record.name})`,
      }).where(eq(documents.slug, source.recordId));
    }
    await tx.insert(adminAuditLogs).values({
      actorLogin: actor, action: 'update', entityType: 'directory_relationship', entityId: input.sourceId,
      summary: `Updated ${input.kind} relationship`, createdAt: new Date().toISOString(),
    });
  });
  await invalidatePublicCaches(env);
}

export async function removeDirectoryRelationship(id: string, actor: string, env?: DbEnv & CachePurgeEnv) {
  const db = await getDb(env);
  await db.transaction(async (tx) => {
    const removed = await tx.delete(directoryRelationships).where(and(
      eq(directoryRelationships.id, id),
      // Parent relationships reflect the typed building hierarchy.
      or(eq(directoryRelationships.kind, 'located-at'), eq(directoryRelationships.kind, 'issued-by'),
        eq(directoryRelationships.kind, 'references'), eq(directoryRelationships.kind, 'organized-by'), eq(directoryRelationships.kind, 'requires')),
    )).returning();
    if (!removed.length) throw new Error('Relationship unavailable or maintained by its parent record.');
    if (removed[0]!.kind === 'issued-by') {
      await tx.update(documents).set({
        issuingOfficeJson: sql`json_remove(${documents.issuingOfficeJson},'$.directoryRecordId','$.mapHref','$.id')`,
      }).where(eq(documents.slug, removed[0]!.sourceId.slice('document:'.length)));
    }
    await tx.insert(adminAuditLogs).values({
      actorLogin: actor, action: 'delete', entityType: 'directory_relationship', entityId: removed[0]!.sourceId,
      summary: `Removed ${removed[0]!.kind} relationship`, createdAt: new Date().toISOString(),
    });
  });
  await invalidatePublicCaches(env);
}

export type UnresolvedLegacyRelationship = {
  id: string;
  kind: string;
  ownerDomain: string;
  ownerId: string;
  targetDomain: string;
  targetId: string;
  label: string;
  missingEndpoint: 'source' | 'target' | 'both';
};

export async function listUnresolvedLegacyRelationships(env?: DbEnv): Promise<UnresolvedLegacyRelationship[]> {
  const db = await getDb(env);
  const rows = await db.all<UnresolvedLegacyRelationship>(sql`
    WITH mapped AS (
      SELECT
        r.id, r.kind, r.owner_domain AS ownerDomain, r.owner_id AS ownerId,
        r.target_domain AS targetDomain, r.target_id AS targetId, r.label,
        CASE r.owner_domain
          WHEN 'guide' THEN 'guide:' || r.owner_id
          WHEN 'document' THEN 'document:' || r.owner_id
          WHEN 'calendar' THEN 'event:' || r.owner_id
          WHEN 'directory' THEN CASE WHEN instr(r.owner_id, ':') > 0 THEN 'record:' || r.owner_id ELSE 'collection:' || r.owner_id END
          WHEN 'map' THEN CASE WHEN instr(r.owner_id, '::') > 0 THEN 'location:' ELSE 'building:' END || r.owner_id
        END AS mappedSource,
        CASE r.target_domain
          WHEN 'guide' THEN 'guide:' || r.target_id
          WHEN 'document' THEN 'document:' || r.target_id
          WHEN 'calendar' THEN 'event:' || r.target_id
          WHEN 'directory' THEN CASE WHEN instr(r.target_id, ':') > 0 THEN 'record:' || r.target_id ELSE 'collection:' || r.target_id END
          WHEN 'map' THEN CASE WHEN instr(r.target_id, '::') > 0 THEN 'location:' ELSE 'building:' END || r.target_id
        END AS mappedTarget
      FROM cross_feature_relationships r
    )
    SELECT
      m.id, m.kind, m.ownerDomain, m.ownerId, m.targetDomain, m.targetId, m.label,
      CASE
        WHEN s.id IS NULL AND t.id IS NULL THEN 'both'
        WHEN s.id IS NULL THEN 'source'
        ELSE 'target'
      END AS missingEndpoint
    FROM mapped m
    LEFT JOIN directory_entities s ON s.id = m.mappedSource
    LEFT JOIN directory_entities t ON t.id = m.mappedTarget
    WHERE s.id IS NULL OR t.id IS NULL
    ORDER BY m.kind, m.ownerDomain, m.ownerId
  `);
  return rows;
}
