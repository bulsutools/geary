import { managedDocumentOffice, relatedGuidesForDocument } from '#lib/server/public-relationships';
import { getTurnstileKeys } from '#lib/server/turnstile';
import { error } from '@sveltejs/kit';
import { existingGuideSlugs } from '#lib/server/resource-integrations';
import type { PageServerLoad } from './$types';
import { formatArticleDate } from '#lib/articles';
import { getDocumentCategoryMeta } from '#lib/documents';
import { getArticleFreshness } from '#lib/freshness';
import { buildBreadcrumbJsonLd } from '#lib/seo';
import { requestOrigin } from '#lib/seo-runtime';
import { loadDocumentBySlugFromDb } from '#lib/server/repositories/documents';

export const load: PageServerLoad = async ({ params, url, platform }) => {
  const doc = await loadDocumentBySlugFromDb(params.slug, platform?.env);
  if (!doc) {
    error(404, 'Document not found');
  }

  const baseOrigin = requestOrigin(url);
  const documentUrl = new URL(`/documents/${doc.slug}`, baseOrigin).href;
  const categoryMeta = getDocumentCategoryMeta(doc.category);
  const updatedDate = new Date(doc.updatedDate);

  const jsonLd = buildBreadcrumbJsonLd([
    { name: 'Home', url: new URL('/', baseOrigin).href },
    { name: 'Documents', url: new URL('/documents', baseOrigin).href },
    { name: categoryMeta.title, url: new URL(`/documents?category=${categoryMeta.slug}`, baseOrigin).href },
    { name: doc.name },
  ]);

  const guideSlug = (href: string) => /^\/guides\/([a-z0-9-]+)(?:#.*)?$/.exec(href)?.[1];
  const guides = await existingGuideSlugs(
    (doc.resources ?? []).flatMap(({ href }) => guideSlug(href) ?? []), platform?.env,
  );
  const resources = doc.resources?.filter(({ href }) => {
    const slug = guideSlug(href);
    return !slug || guides.has(slug);
  });

  const [office, related] = await Promise.all([
    managedDocumentOffice(doc.slug, doc.issuingOffice, platform?.env).catch(() => doc.issuingOffice && { ...doc.issuingOffice, mapHref: undefined }),
    relatedGuidesForDocument(doc.slug, platform?.env).catch(() => []),
  ]);
  const combined = [...(resources ?? [])];
  for (const action of related) {
    if (!combined.some(({ href }) => href === action.href)) combined.push({ label: action.label, href: action.href });
  }

  return {
    turnstileSiteKey: getTurnstileKeys(platform?.env).siteKey,
    siteOrigin: baseOrigin,
    documentUrl,
    doc: { ...doc, issuingOffice: office, resources: combined },
    categoryMeta,
    formattedDate: formatArticleDate(updatedDate),
    freshness: getArticleFreshness({
      updatedDate,
      category: doc.category,
      freshnessMode: doc.freshnessMode ?? 'time-sensitive',
    }),
    jsonLd,
  };
};
