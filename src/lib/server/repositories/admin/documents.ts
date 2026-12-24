import { eq } from 'drizzle-orm';
import { documentSchema, type DocumentFrontmatter } from '#lib/document-schema';
import { invalidatePublicCaches } from '#lib/server/cache-purge';
import { getDb } from '#lib/server/db';
import { documents } from '#lib/server/db/schema';
import { syncDocumentIssuer, syncDocumentReferences } from '#lib/server/directories/sync-references';
import { clearAcreState } from '#lib/server/directories/acre';
import { ensureDocumentsSeeded } from '#lib/server/repositories/documents';
import { recordAudit, slugPattern, type AdminRuntimeEnv } from './shared';

export async function upsertDocument(
  input: DocumentFrontmatter,
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
) {
  const parsed = documentSchema.parse(input);
  if (!slugPattern.test(parsed.slug)) {
    throw new Error('Slug must use lowercase letters, numbers, and hyphens only.');
  }

  const db = await getDb(runtimeEnv);
  await ensureDocumentsSeeded(db);

  const existing = await db
    .select({ slug: documents.slug })
    .from(documents)
    .where(eq(documents.slug, parsed.slug))
    .limit(1);

  const values = {
    slug: parsed.slug,
    name: parsed.name,
    category: parsed.category,
    shortDescription: parsed.shortDescription,
    aliasesJson: JSON.stringify(parsed.aliases ?? []),
    summaryJson: parsed.summary ? JSON.stringify(parsed.summary) : null,
    requirementsJson: JSON.stringify(parsed.requirements ?? []),
    stepsJson: JSON.stringify(parsed.steps ?? []),
    resourcesJson: JSON.stringify(parsed.resources ?? []),
    issuingOfficeJson: parsed.issuingOffice ? JSON.stringify(parsed.issuingOffice) : null,
    noticesJson: JSON.stringify(parsed.notices ?? []),
    faqsJson: JSON.stringify(parsed.faqs ?? []),
    additionalNotesMarkdown: parsed.additionalNotesMarkdown ?? null,
    sourcesJson: JSON.stringify(parsed.sources ?? []),
    updatedDate: parsed.updatedDate,
    verifiedBy: parsed.verifiedBy ?? null,
    legacyArticleSlug: parsed.legacyArticleSlug ?? null,
  };

  await db.transaction(async (tx) => {
    await tx.insert(documents).values(values).onConflictDoUpdate({ target: documents.slug, set: values });
    await syncDocumentIssuer(tx, parsed);
    await syncDocumentReferences(tx, parsed.slug);
  });

  await recordAudit(db, {
    actorLogin,
    action: existing.length > 0 ? 'update' : 'create',
    entityType: 'document',
    entityId: parsed.slug,
    summary: `${existing.length > 0 ? 'Updated' : 'Created'} document "${parsed.name}" (${parsed.slug})`,
  });

  await invalidatePublicCaches(runtimeEnv);
  return parsed;
}

export async function verifyDocumentToday(
  slug: string,
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
) {
  const db = await getDb(runtimeEnv);
  await ensureDocumentsSeeded(db);
  const rows = await db.select().from(documents).where(eq(documents.slug, slug)).limit(1);
  if (rows.length === 0) {
    throw new Error(`Document "${slug}" not found`);
  }

  const today = new Date().toISOString().slice(0, 10);
  await db.update(documents).set({ updatedDate: today }).where(eq(documents.slug, slug));

  await recordAudit(db, {
    actorLogin,
    action: 'update',
    entityType: 'document',
    entityId: slug,
    summary: `Confirmed document "${rows[0].name}" (${slug}) updated (${today})`,
  });

  await invalidatePublicCaches(runtimeEnv);
  return today;
}

export async function deleteDocument(
  slug: string,
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
) {
  const db = await getDb(runtimeEnv);
  await ensureDocumentsSeeded(db);
  const deleted = await db
    .delete(documents)
    .where(eq(documents.slug, slug))
    .returning({ slug: documents.slug, name: documents.name });

  if (deleted.length === 0) {
    throw new Error(`Document "${slug}" not found`);
  }
  await clearAcreState(db, 'document:' + slug);

  await recordAudit(db, {
    actorLogin,
    action: 'delete',
    entityType: 'document',
    entityId: slug,
    summary: `Deleted document "${deleted[0].name}" (${slug})`,
  });

  await invalidatePublicCaches(runtimeEnv);
}

