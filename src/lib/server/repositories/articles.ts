import { asc, eq } from 'drizzle-orm';
import { buildDynamicCategories, type CategoryIcon, type CategoryMeta } from '../../../data/categories';
import type { SearchIndexItem } from '#lib/search';
import { getDb, type DbEnv, type GearyDb } from '#lib/server/db';
import { articles, resourceCategories } from '#lib/server/db/schema';
import { buildSearchIndex, type MarkdownHeading, type ParsedArticle } from '#lib/server/markdown';

function parseJsonArray<T>(raw: string | null): T[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function hydrateArticle(
  row: typeof articles.$inferSelect
): ParsedArticle {
  const sources = row.sourcesJson
    ? parseJsonArray<{ label: string; url?: string }>(row.sourcesJson)
    : undefined;

  return {
    id: row.slug,
    slug: row.slug,
    data: {
      title: row.title,
      category: row.category,
      ...(row.categoryIcon ? { categoryIcon: row.categoryIcon as CategoryIcon } : {}),
      updatedDate: new Date(row.updatedDate),
      ...(row.source ? { source: row.source } : {}),
      ...(row.sourceUrl ? { sourceUrl: row.sourceUrl } : {}),
      ...(sources && sources.length > 0 ? { sources } : {}),
    },
    body: row.body,
    html: row.html,
    headings: parseJsonArray<MarkdownHeading>(row.headingsJson),
    preview: row.preview,
  };
}


export async function loadAllArticles(runtimeEnv?: DbEnv, existingDb?: GearyDb): Promise<ParsedArticle[]> {
  const db = existingDb ?? (await getDb(runtimeEnv));
  const rows = await db.select().from(articles).orderBy(asc(articles.title));
  return rows.map((row) => hydrateArticle(row));
}

export async function loadArticleSitemapEntries(
  runtimeEnv?: DbEnv,
  existingDb?: GearyDb,
): Promise<Array<{ slug: string; updatedDate: string }>> {
  const db = existingDb ?? (await getDb(runtimeEnv));
  return db
    .select({ slug: articles.slug, updatedDate: articles.updatedDate })
    .from(articles)
    .orderBy(asc(articles.slug));
}

export async function loadArticleBySlug(
  slug: string,
  runtimeEnv?: DbEnv,
  existingDb?: GearyDb,
): Promise<ParsedArticle | undefined> {
  const db = existingDb ?? (await getDb(runtimeEnv));
  const [row] = await db.select().from(articles).where(eq(articles.slug, slug)).limit(1);
  if (!row) return undefined;
  return hydrateArticle(row);
}

export async function loadSearchIndex(runtimeEnv?: DbEnv, existingDb?: GearyDb): Promise<SearchIndexItem[]> {
  return buildSearchIndex(await loadAllArticles(runtimeEnv, existingDb));
}

export async function loadDynamicCategories(runtimeEnv?: DbEnv): Promise<CategoryMeta[]> {
  const db = await getDb(runtimeEnv);
  const [rows, stored] = await Promise.all([
    db.select({ category: articles.category, categoryIcon: articles.categoryIcon }).from(articles),
    db
      .select({ slug: resourceCategories.slug, title: resourceCategories.title, icon: resourceCategories.icon })
      .from(resourceCategories)
      .where(eq(resourceCategories.domain, 'guide'))
      .catch(() => []),
  ]);
  return buildDynamicCategories(
    rows.map((row) => ({
      data: {
        category: row.category,
        ...(row.categoryIcon ? { categoryIcon: row.categoryIcon as CategoryIcon } : {}),
      },
    })),
    stored.map((item) => ({
      slug: item.slug,
      title: item.title,
      icon: item.icon as CategoryIcon,
    })),
  );
}

export async function loadDynamicCategoryBySlug(
  slug: string,
  runtimeEnv?: DbEnv,
): Promise<CategoryMeta | undefined> {
  const categories = await loadDynamicCategories(runtimeEnv);
  return categories.find((category) => category.slug === slug);
}
