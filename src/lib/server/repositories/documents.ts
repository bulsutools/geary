import { asc, eq } from 'drizzle-orm';
import { Marked } from 'marked';
import { documentSchema, type DocumentCategorySlug, type DocumentFrontmatter } from '#lib/document-schema';
import type { CompiledDocument } from '#lib/documents';
import { getDb, type DbEnv, type GearyDb } from '#lib/server/db';
import { crossFeatureState, documents } from '#lib/server/db/schema';
import { ALL_DOCUMENTS } from '../../../content/documents';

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

function hydrateDocument(row: typeof documents.$inferSelect): CompiledDocument {
  const raw: DocumentFrontmatter = {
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
    ...(row.verifiedBy ? { verifiedBy: row.verifiedBy } : {}),
    ...(row.legacyArticleSlug ? { legacyArticleSlug: row.legacyArticleSlug } : {}),
  };
  const parsed = documentSchema.parse(raw);
  return compileDocumentRecord(parsed);
}

export async function ensureDocumentsSeeded(db: GearyDb): Promise<void> {
  const id = 'document-seed';
  if ((await db.select().from(crossFeatureState).where(eq(crossFeatureState.id, id)).limit(1)).length) return;
  await db.transaction(async (tx) => {
    if ((await tx.select().from(crossFeatureState).where(eq(crossFeatureState.id, id)).limit(1)).length) return;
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
            verifiedBy: doc.verifiedBy ?? null,
            legacyArticleSlug: doc.legacyArticleSlug ?? null,
          })
          .onConflictDoNothing();
      }
    }
    await tx.insert(crossFeatureState).values({ id });
  });
}

export async function loadAllDocumentsFromDb(runtimeEnv?: DbEnv): Promise<CompiledDocument[]> {
  try {
    const db = await getDb(runtimeEnv);
    await ensureDocumentsSeeded(db);
    const rows = await db.select().from(documents).orderBy(asc(documents.name));
    return rows.map(hydrateDocument);
  } catch {
    return [...ALL_DOCUMENTS];
  }
}

export async function loadDocumentBySlugFromDb(
  slug: string,
  runtimeEnv?: DbEnv,
): Promise<CompiledDocument | undefined> {
  try {
    const db = await getDb(runtimeEnv);
    await ensureDocumentsSeeded(db);
    const rows = await db.select().from(documents).where(eq(documents.slug, slug)).limit(1);
    return rows[0] ? hydrateDocument(rows[0]) : undefined;
  } catch {
    return ALL_DOCUMENTS.find((d) => d.slug === slug);
  }
}

export async function loadLegacyArticleToDocumentSlug(
  legacySlug: string,
  runtimeEnv?: DbEnv,
): Promise<string | undefined> {
  try {
    const db = await getDb(runtimeEnv);
    await ensureDocumentsSeeded(db);
    const rows = await db
      .select({ slug: documents.slug })
      .from(documents)
      .where(eq(documents.legacyArticleSlug, legacySlug))
      .limit(1);
    return rows[0]?.slug;
  } catch {
    return ALL_DOCUMENTS.find((d) => d.legacyArticleSlug === legacySlug)?.slug;
  }
}
