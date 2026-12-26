import { loadCampusMapLocationOptions } from '#lib/server/document-offices';
import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import type { DocumentFrontmatter } from '#lib/document-schema';
import { upsertDocument } from '#lib/server/repositories/admin';
import { loadDocumentBySlugFromDb, loadDocumentCategories } from '#lib/server/repositories/documents';

export const load: PageServerLoad = async ({ platform }) => {
  const [mapLocations, categories] = await Promise.all([
    loadCampusMapLocationOptions(platform?.env),
    loadDocumentCategories(platform?.env),
  ]);
  return {
    mapLocations,
    categories,
    document: {
      slug: '',
      name: '',
      category: categories[0]?.slug ?? 'academic-records',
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

      parsed.updatedDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(new Date());
      await upsertDocument(parsed, locals.adminUser!.githubLogin, platform?.env);
      redirect(303, `/admin/documents/${parsed.slug}?saved=1`);
    } catch (err) {
      if (err && typeof err === 'object' && 'status' in err && 'location' in err) throw err;
      return fail(400, { error: err instanceof Error ? err.message : 'Failed to create document.' });
    }
  },
};

