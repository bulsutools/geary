import { asc, eq } from 'drizzle-orm';
import { Marked } from 'marked';
import { DOCUMENT_CATEGORIES, type DocumentCategoryMeta, type DocumentCategorySlug, type DocumentFrontmatter } from '#lib/document-schema';
import { formatCategoryTitle, normalizeCategory, type CategoryIcon } from '../../../data/categories';
import type { CompiledDocument } from '#lib/documents';
import { getDb, type DbEnv, type GearyDb } from '#lib/server/db';
import { seedState, documents, resourceCategories } from '#lib/server/db/schema';
import { logServerError } from '#lib/server/log';

const marked = new Marked({ gfm: true, breaks: false });

function parseJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function compileDocumentRecord(doc: DocumentFrontmatter): CompiledDocument {
  return {
    ...doc,
    ...(doc.additionalNotesMarkdown
      ? { additionalNotesHtml: marked.parse(doc.additionalNotesMarkdown) as string }
      : {}),
    ...(doc.faqs && doc.faqs.length > 0
      ? {
          compiledFaqs: doc.faqs.map((faq) => ({
            ...faq,
            answerHtml: marked.parse(faq.answer) as string,
          })),
        }
      : {}),
  };
}

/**
 * Hydrate a trusted document row read from the database.
 * Runtime Zod validation is enforced on write/admin paths, not on hot reads.
 * Pass `compileMarkdown = false` for list/index reads that do not render HTML.
 */
function hydrateDocument(row: typeof documents.$inferSelect, compileMarkdown = true): CompiledDocument {
  const doc: DocumentFrontmatter = {
    slug: row.slug,
    name: row.name,
    category: row.category as DocumentCategorySlug,
    shortDescription: row.shortDescription,
    aliases: parseJson(row.aliasesJson, []),
    ...(row.summaryJson ? { summary: parseJson(row.summaryJson, undefined) } : {}),
    requirements: parseJson(row.requirementsJson, []),
    steps: parseJson(row.stepsJson, []),
    resources: parseJson(row.resourcesJson, []),
    ...(row.issuingOfficeJson ? { issuingOffice: parseJson(row.issuingOfficeJson, undefined) } : {}),
    notices: parseJson(row.noticesJson, []),
    faqs: parseJson(row.faqsJson, []),
    ...(row.additionalNotesMarkdown ? { additionalNotesMarkdown: row.additionalNotesMarkdown } : {}),
    sources: parseJson(row.sourcesJson, []),
    updatedDate: row.updatedDate,
    ...(row.legacyArticleSlug ? { legacyArticleSlug: row.legacyArticleSlug } : {}),
  };
  Object.assign(doc, {
  });
  return compileMarkdown ? compileDocumentRecord(doc) : doc;
}

export async function ensureDocumentsSeeded(db: GearyDb): Promise<void> {
  const id = 'document-seed';
  if ((await db.select().from(seedState).where(eq(seedState.id, id)).limit(1)).length) return;
  const { ALL_DOCUMENTS } = await import('../../../content/documents');
  await db.transaction(async (tx) => {
    if ((await tx.select().from(seedState).where(eq(seedState.id, id)).limit(1)).length) return;
    const [existing] = await tx.select({ slug: documents.slug }).from(documents).limit(1);
    if (!existing) {
      for (const doc of ALL_DOCUMENTS) {
        await tx
          .insert(documents)
          .values({
            slug: doc.slug,
            name: doc.name,
            category: doc.category,
            shortDescription: doc.shortDescription,
            aliasesJson: JSON.stringify(doc.aliases ?? []),
            summaryJson: doc.summary ? JSON.stringify(doc.summary) : null,
            requirementsJson: JSON.stringify(doc.requirements ?? []),
            stepsJson: JSON.stringify(doc.steps ?? []),
            resourcesJson: JSON.stringify(doc.resources ?? []),
            issuingOfficeJson: doc.issuingOffice ? JSON.stringify(doc.issuingOffice) : null,
            noticesJson: JSON.stringify(doc.notices ?? []),
            faqsJson: JSON.stringify(doc.faqs ?? []),
            additionalNotesMarkdown: doc.additionalNotesMarkdown ?? null,
            sourcesJson: JSON.stringify(doc.sources ?? []),
            updatedDate: doc.updatedDate,
            legacyArticleSlug: doc.legacyArticleSlug ?? null,
          })
          .onConflictDoNothing();
      }
    }
    await tx.insert(seedState).values({ id });
  });
}

export async function loadAllDocumentsFromDb(
  runtimeEnv?: DbEnv,
  existingDb?: GearyDb,
  compileMarkdown = false,
): Promise<CompiledDocument[]> {
  try {
    const db = existingDb ?? (await getDb(runtimeEnv));
    const rows = await db.select().from(documents).orderBy(asc(documents.name));
    return rows.map((row) => hydrateDocument(row, compileMarkdown));
  } catch (err) {
    logServerError(err, { scope: 'documents.loadAll' });
    throw err;
  }
}

export async function loadDocumentSitemapEntries(
  runtimeEnv?: DbEnv,
  existingDb?: GearyDb,
): Promise<Array<{ slug: string; updatedDate: string }>> {
  const db = existingDb ?? (await getDb(runtimeEnv));
  return db
    .select({ slug: documents.slug, updatedDate: documents.updatedDate })
    .from(documents)
    .orderBy(asc(documents.slug));
}

export async function loadDocumentBySlugFromDb(
  slug: string,
  runtimeEnv?: DbEnv,
  existingDb?: GearyDb,
): Promise<CompiledDocument | undefined> {
  try {
    const db = existingDb ?? (await getDb(runtimeEnv));
    const rows = await db.select().from(documents).where(eq(documents.slug, slug)).limit(1);
    return rows[0] ? hydrateDocument(rows[0], true) : undefined;
  } catch (err) {
    logServerError(err, { scope: 'documents.loadBySlug', detail: { slug } });
    throw err;
  }
}

export async function loadLegacyArticleToDocumentSlug(
  legacySlug: string,
  runtimeEnv?: DbEnv,
  existingDb?: GearyDb,
): Promise<string | undefined> {
  try {
    const db = existingDb ?? (await getDb(runtimeEnv));
    const rows = await db
      .select({ slug: documents.slug })
      .from(documents)
      .where(eq(documents.legacyArticleSlug, legacySlug))
      .limit(1);
    return rows[0]?.slug;
  } catch (err) {
    logServerError(err, { scope: 'documents.legacyLookup', detail: { legacySlug } });
    return undefined;
  }
}

export async function loadDocumentCategories(
  runtimeEnv?: DbEnv,
  existingDb?: GearyDb,
): Promise<DocumentCategoryMeta[]> {
  const db = existingDb ?? (await getDb(runtimeEnv));
  const [docRows, stored] = await Promise.all([
    db.select({ category: documents.category }).from(documents).catch(() => []),
    db
      .select({ slug: resourceCategories.slug, title: resourceCategories.title, icon: resourceCategories.icon })
      .from(resourceCategories)
      .where(eq(resourceCategories.domain, 'document'))
      .catch(() => []),
  ]);

  const map = new Map<string, DocumentCategoryMeta>();
  for (const cat of DOCUMENT_CATEGORIES) {
    map.set(cat.slug, { ...cat });
  }
  for (const row of docRows) {
    const slug = normalizeCategory(row.category);
    if (!slug || map.has(slug)) continue;
    const title = formatCategoryTitle(slug);
    map.set(slug, { slug, title, description: `BulSU documents under ${title}.`, icon: 'document' });
  }
  for (const item of stored) {
    const slug = normalizeCategory(item.slug);
    if (!slug) continue;
    const title = item.title.trim() || formatCategoryTitle(slug);
    const existing = map.get(slug);
    if (existing) {
      existing.title = title;
      if (item.icon) existing.icon = item.icon as CategoryIcon;
    } else {
      map.set(slug, {
        slug,
        title,
        description: `BulSU documents under ${title}.`,
        icon: (item.icon as CategoryIcon) || 'document',
      });
    }
  }
  return Array.from(map.values()).sort((a, b) => a.title.localeCompare(b.title));
}
