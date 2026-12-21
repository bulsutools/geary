import { publicDirectoryRelationships } from '#lib/server/directories/public-relations';
import { contextualTarget } from '#lib/resource-links';
import { getTurnstileKeys } from '#lib/server/turnstile';
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { formatArticleDate } from '#lib/articles';
import { getDocumentCategoryMeta } from '#lib/documents';
import { getArticleFreshness } from '#lib/freshness';
import { buildBreadcrumbJsonLd } from '#lib/seo';
import { requestOrigin } from '#lib/seo-runtime';
import { loadDocumentBySlugFromDb } from '#lib/server/repositories/documents';
import { loadDocumentOffices } from '#lib/server/document-offices';
import { savedOfficeMapHref } from '#lib/document-map-links';

export const load: PageServerLoad = async ({ params, url, platform }) => {
  const doc = await loadDocumentBySlugFromDb(params.slug, platform?.env);
  if (!doc) {
    error(404, 'Document not found');
  }

  const baseOrigin = requestOrigin(url);
  const documentUrl = new URL(`/documents/${doc.slug}`, baseOrigin).href;
  const categoryMeta = getDocumentCategoryMeta(doc.category);
  const updatedDate = new Date(doc.updatedDate);
  const { offices, buildings } = await loadDocumentOffices(platform?.env);
  function locationParts(text: string, officeId?: string, legacyHref?: string) {
    const office = offices.find(({ id }) => id === officeId);
    const href = office?.mapHref ?? savedOfficeMapHref(buildings, legacyHref);
    return [{ text: office?.name ?? text, href }];
  }
  const stepLocations = (doc.steps ?? []).map((step) =>
    step.office ? locationParts(step.office, step.officeDirectoryRecordId, step.officeMapHref) : [],
  );
  const officeLocation = doc.issuingOffice
    ? locationParts(doc.issuingOffice.name, doc.issuingOffice.directoryRecordId, doc.issuingOffice.mapHref)
    : [];
  const summaryLocation = doc.summary?.issuingOffice
    ? locationParts(doc.summary.issuingOffice, doc.summary.issuingOfficeDirectoryRecordId)[0]
    : undefined;

  const jsonLd = buildBreadcrumbJsonLd([
    { name: 'Home', url: new URL('/', baseOrigin).href },
    { name: 'Documents', url: new URL('/documents', baseOrigin).href },
    { name: categoryMeta.title, url: new URL(`/documents?category=${categoryMeta.slug}`, baseOrigin).href },
    { name: doc.name },
  ]);

  return {
    turnstileSiteKey: getTurnstileKeys(platform?.env).siteKey,
    siteOrigin: baseOrigin,
    documentUrl,
    doc: { ...doc, resources: doc.resources?.filter(({ href }) => !contextualTarget(href)) },
    relatedRecords: (await publicDirectoryRelationships(platform?.env))['document:' + doc.slug] ?? [],
    stepLocations,
    officeLocation,
    summaryLocation,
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
