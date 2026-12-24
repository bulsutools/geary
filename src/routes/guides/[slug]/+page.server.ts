import { getTurnstileKeys } from '#lib/server/turnstile';
import { error, redirect } from '@sveltejs/kit';
import { resolveInlineGuideCards } from '#lib/server/guide-card-resolution';
import type { PageServerLoad } from './$types';
import { getCategoryBySlug } from '../../../data/categories';
import { formatArticleDate, resolveArticleSources } from '#lib/articles';
import { defaultVolatilityForGuide } from '#lib/freshness';
import { publicResourceMeta } from '#lib/public-reliability';
import { buildArticleJsonLd, buildBreadcrumbJsonLd } from '#lib/seo';
import { requestOrigin } from '#lib/seo-runtime';
import { getDb } from '#lib/server/db';
import { logServerError } from '#lib/server/log';
import { loadArticleBySlug } from '#lib/server/repositories/articles';
import { loadLegacyArticleToDocumentSlug } from '#lib/server/repositories/documents';
import { loadLegacyArticleToDirectorySlug } from '#lib/server/repositories/directories';
import { loadPublicRelationshipsForEntity } from '#lib/server/directories/public-relations';

export const load: PageServerLoad = async ({ params, url, platform }) => {
  const db = await getDb(platform?.env);
  const article = await loadArticleBySlug(params.slug, platform?.env, db);

  if (!article) {
    const [migratedDocumentSlug, migratedDirectorySlug] = await Promise.all([
      loadLegacyArticleToDocumentSlug(params.slug, platform?.env, db),
      loadLegacyArticleToDirectorySlug(params.slug, platform?.env, db),
    ]);
    if (migratedDocumentSlug) {
      redirect(301, `/documents/${migratedDocumentSlug}`);
    }
    if (migratedDirectorySlug) {
      redirect(301, `/directories/${migratedDirectorySlug}`);
    }
    error(404, 'Student guide not found');
  }

  const categoryMeta = getCategoryBySlug(article.data.category) ?? {
    slug: article.data.category,
    title: article.data.category,
    description: `BulSU student articles on ${article.data.category}.`,
    icon: article.data.categoryIcon ?? 'document',
  };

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

  const inlineCards = await resolveInlineGuideCards(article.html, platform?.env, db).catch((err) => {
    logServerError(err, { scope: 'guides.inlineCards', route: url.pathname });
    return {};
  });
  const related = await loadPublicRelationshipsForEntity('guide:' + article.slug, platform?.env, db).catch((err) => {
    logServerError(err, { scope: 'guides.related', route: url.pathname });
    return [];
  });

  return {
    inlineCards,
    related,
    guideSlug: article.slug,
    turnstileSiteKey: getTurnstileKeys(platform?.env).siteKey,
    activeCategory: categoryMeta.slug,
    title: article.data.title,
    preview: article.preview,
    modifiedTime: article.data.updatedDate.toISOString(),
    formattedDate: formatArticleDate(article.data.updatedDate),
    verifiedBy: article.lastVerifiedAt ? article.verifiedBy ?? null : null,
    reliability: publicResourceMeta(article, {
      type: 'guide',
      category: article.data.category,
      fallbackVolatility: defaultVolatilityForGuide({
        freshnessMode: article.freshnessMode,
        category: article.data.category,
        categoryDefaultFreshnessMode: article.categoryDefaultFreshnessMode,
        body: article.body,
      }),
    }),
    articleUrl,
    categoryMeta,
    headings: article.headings,
    html: article.html,
    sources: resolvedSources,
    jsonLd,
  };
};
