import { getTurnstileKeys } from '#lib/server/turnstile';
import { error, redirect } from '@sveltejs/kit';
import { resolveInlineGuideCards } from '#lib/server/guide-card-resolution';
import type { PageServerLoad } from './$types';
import { formatArticleDate, resolveArticleSources } from '#lib/articles';
import { getArticleFreshness } from '#lib/freshness';
import { buildArticleJsonLd, buildBreadcrumbJsonLd } from '#lib/seo';
import { requestOrigin } from '#lib/seo-runtime';
import { loadArticleBySlug, loadDynamicCategoryBySlug } from '#lib/server/repositories/articles';
import { loadLegacyArticleToDocumentSlug } from '#lib/server/repositories/documents';
import { loadLegacyArticleToDirectorySlug } from '#lib/server/repositories/directories';

export const load: PageServerLoad = async ({ params, url, platform }) => {
  const [migratedDocumentSlug, migratedDirectorySlug] = await Promise.all([
    loadLegacyArticleToDocumentSlug(params.slug, platform?.env),
    loadLegacyArticleToDirectorySlug(params.slug, platform?.env),
  ]);
  if (migratedDocumentSlug) {
    redirect(301, `/documents/${migratedDocumentSlug}`);
  }
  if (migratedDirectorySlug) {
    redirect(301, `/directories/${migratedDirectorySlug}`);
  }

  const article = await loadArticleBySlug(params.slug, platform?.env);
  if (!article) {
    error(404, 'Student guide not found');
  }

  const categoryMeta = await loadDynamicCategoryBySlug(article.data.category, platform?.env);
  if (!categoryMeta) {
    error(500, `Unknown category slug: ${article.data.category}`);
  }

  const baseOrigin = requestOrigin(url);
  const articleUrl = new URL(`/guides/${article.slug}`, baseOrigin).href;
  const resolvedSources = resolveArticleSources(article.data);

  const jsonLd = [
    buildArticleJsonLd({
      title: article.data.title,
      description: article.preview,
      url: articleUrl,
      dateModified: article.data.updatedDate,
      section: categoryMeta.title,
      source: article.data.source,
      sourceUrl: article.data.sourceUrl,
      sources: article.data.sources,
    }),
    buildBreadcrumbJsonLd([
      { name: 'Home', url: new URL('/', baseOrigin).href },
      { name: 'Student Guides', url: new URL('/guides', baseOrigin).href },
      {
        name: categoryMeta.title,
        url: new URL(`/guides?category=${categoryMeta.slug}`, baseOrigin).href,
      },
      { name: article.data.title },
    ]),
  ];

  const inlineCards = await resolveInlineGuideCards(article.html, platform?.env).catch(() => ({}));
  return {
    inlineCards,
    guideSlug: article.slug,
    turnstileSiteKey: getTurnstileKeys(platform?.env).siteKey,
    activeCategory: categoryMeta.slug,
    title: article.data.title,
    preview: article.preview,
    modifiedTime: article.data.updatedDate.toISOString(),
    formattedDate: formatArticleDate(article.data.updatedDate),
    verifiedBy: article.verifiedBy ?? null,
    freshness: getArticleFreshness({
      updatedDate: article.data.updatedDate,
      category: article.data.category,
      body: article.body,
      freshnessMode: article.freshnessMode,
      categoryDefaultFreshnessMode: article.categoryDefaultFreshnessMode,
    }),
    articleUrl,
    categoryMeta,
    headings: article.headings,
    html: article.html,
    sources: resolvedSources,
    jsonLd,
  };
};
