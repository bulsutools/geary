import { contextualTarget } from '#lib/resource-links';
import { getTurnstileKeys } from '#lib/server/turnstile';
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { formatArticleDate } from '#lib/articles';
import { getDocumentCategoryMeta } from '#lib/documents';
import { buildBreadcrumbJsonLd } from '#lib/seo';
import { requestOrigin } from '#lib/seo-runtime';
import { getDb } from '#lib/server/db';
import { logServerError } from '#lib/server/log';
import { loadDocumentBySlugFromDb, loadDocumentCategories } from '#lib/server/repositories/documents';
import { loadDocumentOffices } from '#lib/server/document-offices';
import { savedOfficeMapHref } from '#lib/document-map-links';
import { collectDocumentReferenceHrefs } from '#lib/document-reference-hrefs';
import {
  loadPublicActionsForHrefs,
  loadPublicRelationshipsForEntity,
  mergeRelatedActions,
} from '#lib/server/directories/public-relations';
import { loadReviewStateForEntity } from '#lib/server/repositories/freshness';
import { evaluateFreshness } from '#lib/freshness';

export const load: PageServerLoad = async ({ params, url, platform }) => {
  let loaded: {
    doc: Awaited<ReturnType<typeof loadDocumentBySlugFromDb>>;
    offices: Awaited<ReturnType<typeof loadDocumentOffices>>['offices'];
    buildings: Awaited<ReturnType<typeof loadDocumentOffices>>['buildings'];
    related: Awaited<ReturnType<typeof loadPublicRelationshipsForEntity>>;
    documentCategories: Awaited<ReturnType<typeof loadDocumentCategories>>;
  };
  try {
    const db = await getDb(platform?.env);
    const [doc, { offices, buildings }, documentCategories] = await Promise.all([
      loadDocumentBySlugFromDb(params.slug, platform?.env, db),
      loadDocumentOffices(platform?.env, db),
      loadDocumentCategories(platform?.env, db),
    ]);
    const indexed = doc
      ? await loadPublicRelationshipsForEntity('document:' + doc.slug, platform?.env, db).catch((err) => {
          logServerError(err, { scope: 'documents.detail.related', route: url.pathname });
          return [];
        })
      : [];
    const linked = doc
      ? await loadPublicActionsForHrefs(
          'document:' + doc.slug,
          collectDocumentReferenceHrefs(doc),
          platform?.env,
          db,
        ).catch((err) => {
          logServerError(err, { scope: 'documents.detail.linked', route: url.pathname });
          return [];
        })
      : [];
    loaded = { doc, offices, buildings, related: mergeRelatedActions(indexed, linked), documentCategories };
  } catch (err) {
    logServerError(err, { scope: 'documents.detail.load', route: url.pathname });
    error(503, 'This document is temporarily unavailable. Please try again shortly.');
  }
  const { doc, offices, buildings, related, documentCategories } = loaded;
  if (!doc) {
    error(404, 'Document not found');
  }
  const review = await loadReviewStateForEntity('document:' + doc.slug, platform?.env).catch(() => null);
  const freshness = evaluateFreshness({
    verifiedAt: review?.verifiedAt,
    updatedDate: doc.updatedDate,
    intervalDays: review?.reviewIntervalDays,
    domain: 'document',
  });

  const baseOrigin = requestOrigin(url);
  const documentUrl = new URL(`/documents/${doc.slug}`, baseOrigin).href;
  const categoryMeta = getDocumentCategoryMeta(doc.category, documentCategories);
  const updatedDate = new Date(doc.updatedDate);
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
    stepLocations,
    officeLocation,
    summaryLocation,
    related,
    freshness,
    categoryMeta,
    formattedDate: formatArticleDate(updatedDate),
    formattedVerifiedDate: freshness.verifiedAt ? formatArticleDate(new Date(`${freshness.verifiedAt}T00:00:00Z`)) : null,
    jsonLd,
  };
};
