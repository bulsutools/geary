import { loadDocumentOffices } from '#lib/server/document-offices';
import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import type { DocumentFrontmatter } from '#lib/document-schema';
import {
  upsertDocument,
} from '#lib/server/repositories/admin';
import { loadDocumentBySlugFromDb } from '#lib/server/repositories/documents';

export const load: PageServerLoad = async ({ params, url, platform }) => {
  const [doc, { offices }] = await Promise.all([
    loadDocumentBySlugFromDb(params.slug, platform?.env),
    loadDocumentOffices(platform?.env),
  ]);
  if (!doc) error(404, 'Document not found');

  return {
    document: doc,
    offices,
    saved: url.searchParams.get('saved') === '1',
  };
};

export const actions: Actions = {
  save: async ({ request, params, locals, platform }) => {
    const form = await request.formData();
    const rawPayload = String(form.get('payloadJson') ?? '');

    try {
      const parsed = JSON.parse(rawPayload) as DocumentFrontmatter;
      parsed.slug = params.slug;

      await upsertDocument(parsed, locals.adminUser!.githubLogin, platform?.env);
      return { saved: true };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Failed to save document.' });
    }
  },

};
