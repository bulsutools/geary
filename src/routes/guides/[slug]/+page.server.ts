import { getTurnstileKeys } from '#lib/server/turnstile';
import { error, redirect } from '@sveltejs/kit';
import { resolveInlineGuideCards } from '#lib/server/guide-card-resolution';
import type { PageServerLoad } from './$types';
import { getCategoryBySlug } from '../../../data/categories';
import { formatArticleDate, resolveArticleSources } from '#lib/articles';
import { buildArticleJsonLd, buildBreadcrumbJsonLd } from '#lib/seo';
import { requestOrigin } from '#lib/seo-runtime';
import { getDb } from '#lib/server/db';
import { logServerError } from '#lib/server/log';
import { loadArticleBySlug } from '#lib/server/repositories/articles';
import { loadLegacyArticleToDocumentSlug } from '#lib/server/repositories/documents';
import { loadLegacyArticleToDirectorySlug } from '#lib/server/repositories/directories';
import { loadPublicRelationshipsForEntity } from '#lib/server/directories/public-relations';
import { loadReviewStateForEntity } from '#lib/server/repositories/freshness';
import { evaluateFreshness } from '#lib/freshness';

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

  const [inlineCards, related, review] = await Promise.all([
    resolveInlineGuideCards(article.html, platform?.env, db).catch((err) => {
      logServerError(err, { scope: 'guides.inlineCards', route: url.pathname });
      return {};
    }),
    loadPublicRelationshipsForEntity('guide:' + article.slug, platform?.env, db).catch((err) => {
      logServerError(err, { scope: 'guides.related', route: url.pathname });
      return [];
    }),
    loadReviewStateForEntity('guide:' + article.slug, platform?.env, db).catch(() => null),
  ]);
  const updatedIso = article.data.updatedDate.toISOString().slice(0, 10);
  const freshness = evaluateFreshness({
    verifiedAt: review?.verifiedAt,
    updatedDate: updatedIso,
    intervalDays: review?.reviewIntervalDays,
    domain: 'guide',
  });

  return {
    inlineCards,
    related,
    freshness,
    guideSlug: article.slug,
    turnstileSiteKey: getTurnstileKeys(platform?.env).siteKey,
    activeCategory: categoryMeta.slug,
    title: article.data.title,
    preview: article.preview,
    modifiedTime: article.data.updatedDate.toISOString(),
    formattedDate: formatArticleDate(article.data.updatedDate),
    formattedVerifiedDate: freshness.verifiedAt ? formatArticleDate(new Date(`${freshness.verifiedAt}T00:00:00Z`)) : null,
    articleUrl,
    categoryMeta,
    headings: article.headings,
    html: article.html,
    sources: resolvedSources,
    jsonLd,
  };
};
