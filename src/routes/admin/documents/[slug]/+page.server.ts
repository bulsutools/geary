import { loadCampusMapLocationOptions } from '#lib/server/document-offices';
import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import type { DocumentFrontmatter } from '#lib/document-schema';
import { upsertDocument } from '#lib/server/repositories/admin';
import { loadDocumentBySlugFromDb, loadDocumentCategories } from '#lib/server/repositories/documents';
import { loadReviewStateForEntity, markEntityVerified } from '#lib/server/repositories/freshness';
import { evaluateFreshness } from '#lib/freshness';

export const load: PageServerLoad = async ({ params, url, platform }) => {
  const [doc, mapLocations, categories, review] = await Promise.all([
    loadDocumentBySlugFromDb(params.slug, platform?.env),
    loadCampusMapLocationOptions(platform?.env),
    loadDocumentCategories(platform?.env),
    loadReviewStateForEntity(`document:${params.slug}`, platform?.env).catch(() => null),
  ]);
  if (!doc) error(404, 'Document not found');

  return {
    document: doc,
    mapLocations,
    categories,
    freshness: evaluateFreshness({
      verifiedAt: review?.verifiedAt,
      updatedDate: doc.updatedDate,
      intervalDays: review?.reviewIntervalDays,
      domain: 'document',
    }),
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
      parsed.updatedDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(new Date());

      await upsertDocument(parsed, locals.adminUser!.githubLogin, platform?.env);
      return { saved: true };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Failed to save document.' });
    }
  },
  markVerified: async ({ params, locals, platform }) => {
    try {
      const saved = await markEntityVerified({
        entityId: `document:${params.slug}`,
        actor: locals.adminUser!.githubLogin,
        domain: 'document',
        summary: `Marked document "${params.slug}" still accurate`,
        env: platform?.env,
      });
      return { verified: true, verifiedAt: saved.verifiedAt };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Failed to mark document verified.' });
    }
  },
};

