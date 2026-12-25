import { loadDocumentOffices } from '#lib/server/document-offices';
import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import type { DocumentFrontmatter } from '#lib/document-schema';
import {
  upsertDocument,
} from '#lib/server/repositories/admin';
import { loadDocumentBySlugFromDb } from '#lib/server/repositories/documents';

export const load: PageServerLoad = async ({ platform }) => {
  const { offices } = await loadDocumentOffices(platform?.env);
  return {
    offices,
    document: {
      slug: '',
      name: '',
      category: 'academic-records' as const,
      shortDescription: '',
      aliases: [],
      requirements: [{ group: 'Base requirements', items: [{ label: '' }] }],
      steps: [{ title: '', instructions: '' }],
      resources: [],
      notices: [],
      faqs: [],
      sources: [],
      updatedDate: new Date().toISOString().slice(0, 10),
    },
  };
};

export const actions: Actions = {
  save: async ({ request, locals, platform }) => {
    const form = await request.formData();
    const rawPayload = String(form.get('payloadJson') ?? '');

    try {
      const parsed = JSON.parse(rawPayload) as DocumentFrontmatter;
      if (!parsed.slug) {
        return fail(400, { error: 'Document slug is required.' });
      }
      const existing = await loadDocumentBySlugFromDb(parsed.slug, platform?.env);
      if (existing) {
        return fail(400, { error: `Document "${parsed.slug}" already exists.` });
      }

      await upsertDocument(parsed, locals.adminUser!.githubLogin, platform?.env);
      redirect(303, `/admin/documents/${parsed.slug}?saved=1`);
    } catch (err) {
      if (err && typeof err === 'object' && 'status' in err && 'location' in err) throw err;
      return fail(400, { error: err instanceof Error ? err.message : 'Failed to create document.' });
    }
  },
};
