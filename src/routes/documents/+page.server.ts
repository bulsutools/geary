import type { PageServerLoad } from './$types';
import { DOCUMENT_CATEGORIES } from '#lib/document-schema';
import { requestOrigin } from '#lib/seo-runtime';
import { loadAllDocumentsFromDb } from '#lib/server/repositories/documents';

export const load: PageServerLoad = async ({ url, platform }) => {
  const allDocuments = await loadAllDocumentsFromDb(platform?.env);
  const documents = allDocuments.map((doc) => ({
    slug: doc.slug,
    name: doc.name,
    shortDescription: doc.shortDescription,
    category: doc.category,
    aliases: doc.aliases,
    updatedDate: doc.updatedDate,
    summary: doc.summary,
    issuingOffice: doc.issuingOffice,
  }));

  return {
    siteOrigin: requestOrigin(url),
    categories: DOCUMENT_CATEGORIES,
    documents,
  };
};
