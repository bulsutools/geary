import { and, eq } from 'drizzle-orm';
import { CATEGORY_ICONS, formatCategoryTitle, normalizeCategory, type CategoryIcon } from '../../../../data/categories';
import { invalidatePublicCaches } from '#lib/server/cache-purge';
import { getDb } from '#lib/server/db';
import { articles, resourceCategories } from '#lib/server/db/schema';
import { syncGuideReferences } from '#lib/server/directories/sync-references';
import { clearAcreState } from '#lib/server/directories/acre';
import { validateGuideCardResources } from '#lib/server/guide-card-resolution';
import { compileArticle } from '#lib/server/markdown';
import { recordAudit, slugPattern, type AdminRuntimeEnv } from './shared';

export async function upsertArticle(
  input: {
    slug: string;
    title: string;
    category: string;
    categoryIcon?: string;
    updatedDate: string;
    source?: string;
    sourceUrl?: string;
    sources?: Array<{ label: string; url?: string }>;
    body: string;
    isNew?: boolean;
  },
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
) {
  const slug = input.slug.trim().toLowerCase();
  if (!slugPattern.test(slug)) {
    throw new Error('Slug must use lowercase letters, numbers, and hyphens only.');
  }

  const parsed = compileArticle(
    slug,
    {
      title: input.title,
      category: input.category,
      ...(input.categoryIcon ? { categoryIcon: input.categoryIcon } : {}),
      updatedDate: input.updatedDate || new Date().toISOString().slice(0, 10),
      ...(input.source ? { source: input.source } : {}),
      ...(input.sourceUrl ? { sourceUrl: input.sourceUrl } : {}),
      ...(input.sources && input.sources.length > 0 ? { sources: input.sources } : {}),
    },
    input.body,
  );

  const db = await getDb(runtimeEnv);
  const [existing] = await db.select({ slug: articles.slug }).from(articles).where(eq(articles.slug, slug)).limit(1);
  if (input.isNew && existing) {
    throw new Error(`An article with slug "${slug}" already exists.`);
  }

  const row = {
    slug: parsed.slug,
    title: parsed.data.title,
    category: parsed.data.category,
    categoryIcon: parsed.data.categoryIcon ?? null,
    updatedDate: parsed.data.updatedDate.toISOString(),
    source: parsed.data.source ?? null,
    sourceUrl: parsed.data.sourceUrl ?? null,
    sourcesJson: parsed.data.sources ? JSON.stringify(parsed.data.sources) : null,
    body: parsed.body,
    html: parsed.html,
    headingsJson: JSON.stringify(parsed.headings),
    preview: parsed.preview,
  };

  await db.transaction(async (tx) => {
    const [previous] = await tx.select().from(articles).where(eq(articles.slug, slug)).limit(1);
    if (input.isNew && previous) throw new Error(`An article with slug "${slug}" already exists.`);
    await tx.insert(articles).values(row).onConflictDoUpdate({ target: articles.slug, set: row });
    await validateGuideCardResources(tx, row.html, previous?.html);
    await syncGuideReferences(tx, slug, row.html);
  });

  await recordAudit(db, {
    actorLogin,
    action: existing ? 'update' : 'create',
    entityType: 'article',
    entityId: slug,
    summary: (existing ? 'Updated' : 'Created') + ' article "' + parsed.data.title + '"',
  });

  await invalidatePublicCaches(runtimeEnv);
  return parsed;
}


export async function deleteArticle(slug: string, actorLogin: string, runtimeEnv?: AdminRuntimeEnv) {
  const db = await getDb(runtimeEnv);
  const [existing] = await db.select().from(articles).where(eq(articles.slug, slug)).limit(1);
  if (!existing) throw new Error('Article not found.');

  await db.delete(articles).where(eq(articles.slug, slug));
  await clearAcreState(db, 'guide:' + slug);
  await recordAudit(db, {
    actorLogin,
    action: 'delete',
    entityType: 'article',
    entityId: slug,
    summary: `Deleted article "${existing.title}"`,
  });
  await invalidatePublicCaches(runtimeEnv);
}

export async function addArticleCategory(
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
    .values({ domain: 'guide', slug, title, icon })
    .onConflictDoUpdate({
      target: [resourceCategories.domain, resourceCategories.slug],
      set: { title, icon },
    });

  await recordAudit(db, {
    actorLogin,
    action: 'create',
    entityType: 'article',
    entityId: 'category:' + slug,
    summary: `Added student guide category "${title}"`,
  });
  await invalidatePublicCaches(runtimeEnv);
  return { slug, title, icon };
}

export async function updateArticleCategory(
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
  const icon = input.icon?.trim();
  if (icon && !(CATEGORY_ICONS as readonly string[]).includes(icon)) {
    throw new Error('Invalid category icon.');
  }

  const db = await getDb(runtimeEnv);
  const [matching, stored] = await Promise.all([
    db.select({ slug: articles.slug }).from(articles).where(eq(articles.category, currentSlug)),
    db
      .select({ slug: resourceCategories.slug })
      .from(resourceCategories)
      .where(and(eq(resourceCategories.domain, 'guide'), eq(resourceCategories.slug, currentSlug)))
      .catch(() => []),
  ]);
  if (matching.length === 0 && stored.length === 0) {
    throw new Error('Category not found.');
  }

  if (matching.length > 0) {
    await db
      .update(articles)
      .set({
        category: nextSlug,
        ...(icon ? { categoryIcon: icon as CategoryIcon } : {}),
      })
      .where(eq(articles.category, currentSlug));
  }

  if (currentSlug !== nextSlug) {
    await db
      .delete(resourceCategories)
      .where(and(eq(resourceCategories.domain, 'guide'), eq(resourceCategories.slug, currentSlug)))
      .catch(() => {});
  }
  await db
    .insert(resourceCategories)
    .values({ domain: 'guide', slug: nextSlug, title, icon: (icon as CategoryIcon) || 'document' })
    .onConflictDoUpdate({
      target: [resourceCategories.domain, resourceCategories.slug],
      set: { title, ...(icon ? { icon: icon as CategoryIcon } : {}) },
    });

  await recordAudit(db, {
    actorLogin,
    action: 'update',
    entityType: 'article',
    entityId: 'category:' + nextSlug,
    summary: `Updated student guide category "${title}"`,
  });
  await invalidatePublicCaches(runtimeEnv);
}
