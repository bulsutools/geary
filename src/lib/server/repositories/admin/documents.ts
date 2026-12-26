import { CATEGORY_ICONS, formatCategoryTitle, normalizeCategory, type CategoryIcon } from '../../../../data/categories';
import { and, eq } from 'drizzle-orm';
import { documentSchema, type DocumentFrontmatter } from '#lib/document-schema';
import { invalidatePublicCaches } from '#lib/server/cache-purge';
import { getDb } from '#lib/server/db';
import { documents, resourceCategories } from '#lib/server/db/schema';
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


export async function addDocumentCategory(
  input: { title: string; icon?: string },
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
) {
  const title = input.title.trim();
  const slug = normalizeCategory(title);
  if (!slug) {
    throw new Error('Category name cannot be empty.');
  }
  const icon = (input.icon?.trim() || 'document') as CategoryIcon;
  if (!(CATEGORY_ICONS as readonly string[]).includes(icon)) {
    throw new Error('Invalid category icon.');
  }

  const db = await getDb(runtimeEnv);
  await db
    .insert(resourceCategories)
    .values({ domain: 'document', slug, title, icon })
    .onConflictDoUpdate({
      target: [resourceCategories.domain, resourceCategories.slug],
      set: { title, icon },
    });

  await recordAudit(db, {
    actorLogin,
    action: 'create',
    entityType: 'document',
    entityId: 'category:' + slug,
    summary: `Added document category "${title}"`,
  });
  await invalidatePublicCaches(runtimeEnv);
  return { slug, title, icon };
}

export async function updateDocumentCategory(
  input: { currentSlug: string; nextSlug: string; title?: string; icon?: string },
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
) {
  const currentSlug = normalizeCategory(input.currentSlug);
  const rawTitle = (input.title ?? input.nextSlug).trim();
  const nextSlug = normalizeCategory(input.nextSlug || rawTitle);
  if (!currentSlug || !nextSlug) {
    throw new Error('Category name cannot be empty.');
  }
  const title = rawTitle || formatCategoryTitle(nextSlug);
  const icon = (input.icon?.trim() || 'document') as CategoryIcon;
  if (!(CATEGORY_ICONS as readonly string[]).includes(icon)) {
    throw new Error('Invalid category icon.');
  }

  const db = await getDb(runtimeEnv);
  await db.update(documents).set({ category: nextSlug }).where(eq(documents.category, currentSlug));

  if (currentSlug !== nextSlug) {
    await db
      .delete(resourceCategories)
      .where(and(eq(resourceCategories.domain, 'document'), eq(resourceCategories.slug, currentSlug)))
      .catch(() => {});
  }
  await db
    .insert(resourceCategories)
    .values({ domain: 'document', slug: nextSlug, title, icon })
    .onConflictDoUpdate({
      target: [resourceCategories.domain, resourceCategories.slug],
      set: { title, icon },
    });

  await recordAudit(db, {
    actorLogin,
    action: 'update',
    entityType: 'document',
    entityId: 'category:' + nextSlug,
    summary: `Updated document category "${title}"`,
  });
  await invalidatePublicCaches(runtimeEnv);
}
