import { asc, eq } from 'drizzle-orm';
import { buildDynamicCategories, type CategoryIcon, type CategoryMeta } from '../../../data/categories';
import type { SearchIndexItem } from '#lib/search';
import { normalizeFreshnessMode } from '#lib/freshness';
import { getDb, type DbEnv, type GearyDb } from '#lib/server/db';
import { articles, categorySettings } from '#lib/server/db/schema';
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
  row: typeof articles.$inferSelect,
  categoryDefaults?: Map<string, ReturnType<typeof normalizeFreshnessMode>>,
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
    freshnessMode: normalizeFreshnessMode(row.freshnessMode),
    ...(row.verifiedBy ? { verifiedBy: row.verifiedBy } : {}),
    lastVerifiedAt: row.lastVerifiedAt,
    reviewIntervalDays: row.reviewIntervalDays,
    volatility: row.volatility,
    verificationSource: row.verificationSource,
    verificationStatus: row.verificationStatus,
    validUntil: row.validUntil,
    categoryDefaultFreshnessMode: categoryDefaults?.get(row.category) ?? 'auto',
    html: row.html,
    headings: parseJsonArray<MarkdownHeading>(row.headingsJson),
    preview: row.preview,
  };
}

export async function loadCategoryFreshnessDefaults(
  runtimeEnv?: DbEnv,
): Promise<Map<string, ReturnType<typeof normalizeFreshnessMode>>> {
  const db = await getDb(runtimeEnv);
  const rows = await db.select().from(categorySettings);
  return new Map(rows.map((r) => [r.slug, normalizeFreshnessMode(r.defaultFreshnessMode)]));
}

export async function loadAllArticles(runtimeEnv?: DbEnv, existingDb?: GearyDb): Promise<ParsedArticle[]> {
  const db = existingDb ?? (await getDb(runtimeEnv));
  const [rows, categoryRows] = await Promise.all([
    db.select().from(articles).orderBy(asc(articles.title)),
    db.select().from(categorySettings),
  ]);
  const categoryDefaults = new Map(
    categoryRows.map((r) => [r.slug, normalizeFreshnessMode(r.defaultFreshnessMode)]),
  );
  return rows.map((row) => hydrateArticle(row, categoryDefaults));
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
  const [[row], categoryRows] = await Promise.all([
    db.select().from(articles).where(eq(articles.slug, slug)).limit(1),
    db.select().from(categorySettings),
  ]);
  if (!row) return undefined;
  const categoryDefaults = new Map(
    categoryRows.map((r) => [r.slug, normalizeFreshnessMode(r.defaultFreshnessMode)]),
  );
  return hydrateArticle(row, categoryDefaults);
}

export async function loadSearchIndex(runtimeEnv?: DbEnv, existingDb?: GearyDb): Promise<SearchIndexItem[]> {
  return buildSearchIndex(await loadAllArticles(runtimeEnv, existingDb));
}

export async function loadDynamicCategories(runtimeEnv?: DbEnv): Promise<CategoryMeta[]> {
  const db = await getDb(runtimeEnv);
  const rows = await db
    .select({ category: articles.category, categoryIcon: articles.categoryIcon })
    .from(articles);
  return buildDynamicCategories(
    rows.map((row) => ({
      data: {
        category: row.category,
        ...(row.categoryIcon ? { categoryIcon: row.categoryIcon as CategoryIcon } : {}),
      },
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
