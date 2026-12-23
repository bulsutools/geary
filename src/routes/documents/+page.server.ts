import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { DOCUMENT_CATEGORIES } from '#lib/document-categories';
import { requestOrigin } from '#lib/seo-runtime';
import { logServerError } from '#lib/server/log';
import { loadAllDocumentsFromDb } from '#lib/server/repositories/documents';

export const load: PageServerLoad = async ({ url, platform }) => {
  try {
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
  } catch (err) {
    logServerError(err, { scope: 'documents.load', route: url.pathname });
    error(503, 'Documents are temporarily unavailable. Please try again shortly.');
  }
};
