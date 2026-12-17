import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { getDocumentCategoryMeta } from '#lib/documents';
import { getArticleFreshness } from '#lib/freshness';
import { deleteDocument } from '#lib/server/repositories/admin';
import { loadAllDocumentsFromDb } from '#lib/server/repositories/documents';

export const load: PageServerLoad = async ({ platform }) => {
  const all = await loadAllDocumentsFromDb(platform?.env);
  return {
    documents: all.map((doc) => ({
      slug: doc.slug,
      name: doc.name,
      category: doc.category,
      categoryTitle: getDocumentCategoryMeta(doc.category).title,
      fee: doc.summary?.fee ?? '',
      processingTime: doc.summary?.processingTime ?? '',
      updatedDate: doc.updatedDate,
      freshness: getArticleFreshness({
        updatedDate: new Date(doc.updatedDate),
        category: 'documents',
        body: '',
        freshnessMode: 'time-sensitive',
      }),
    })),
  };
};

export const actions: Actions = {
  delete: async ({ request, locals, platform }) => {
    const form = await request.formData();
    const slug = String(form.get('slug') ?? '').trim();
    if (!slug) return fail(400, { error: 'Missing document slug.' });

    try {
      await deleteDocument(slug, locals.adminUser!.githubLogin, platform?.env);
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Failed to delete document.' });
    }
    return { deleted: slug };
  },
};
