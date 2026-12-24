import { loadDocumentOffices } from '#lib/server/document-offices';
import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import type { DocumentFrontmatter } from '#lib/document-schema';
import {
  getArticleVerifierName,
  resolveArticleVerification,
  upsertDocument,
  verifyDocumentToday,
} from '#lib/server/repositories/admin';
import { loadDocumentBySlugFromDb } from '#lib/server/repositories/documents';
import { clearResourceVerification, loadResourceReview, verifyResource } from '#lib/server/repositories/admin/verification';
import { handleConfigureReviewAction, handleFlagReviewAction, handleResolveFlagAction } from '#lib/server/review-actions';

export const load: PageServerLoad = async ({ params, locals, url, platform }) => {
  const [doc, verifierName, { offices }, review] = await Promise.all([
    loadDocumentBySlugFromDb(params.slug, platform?.env),
    getArticleVerifierName(locals.adminUser!, platform?.env),
    loadDocumentOffices(platform?.env),
    loadResourceReview('document', params.slug, platform?.env),
  ]);
  if (!doc) error(404, 'Document not found');

  return {
    document: doc,
    verifierName,
    offices,
    review,
    saved: url.searchParams.get('saved') === '1',
  };
};

export const actions: Actions = {
  save: async ({ request, params, locals, platform }) => {
    const form = await request.formData();
    const rawPayload = String(form.get('payloadJson') ?? '');
    const verificationAction = String(form.get('verificationAction') ?? 'unchanged');

    try {
      const parsed = JSON.parse(rawPayload) as DocumentFrontmatter;
      parsed.slug = params.slug;
      const verifiedBy = await resolveArticleVerification(
        verificationAction,
        locals.adminUser!,
        platform?.env,
      );
      const existing = await loadDocumentBySlugFromDb(params.slug, platform?.env);
      if (!existing) return fail(404, { error: 'Document not found.' });
      if (verifiedBy !== undefined) {
        parsed.verifiedBy = verifiedBy ?? undefined;
      } else {
        parsed.verifiedBy = existing.verifiedBy;
      }

      await upsertDocument(parsed, locals.adminUser!.githubLogin, platform?.env);
      if (verificationAction === 'verify') {
        await verifyResource('document', params.slug, locals.adminUser!.githubLogin, platform?.env, { verifiedBy: parsed.verifiedBy ?? null });
      } else if (verificationAction === 'remove' || verificationAction === 'clear') {
        await clearResourceVerification('document', params.slug, locals.adminUser!.githubLogin, platform?.env);
      }
      return { saved: true };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Failed to save document.' });
    }
  },

  verifyToday: async ({ params, locals, platform }) => {
    try {
      await verifyDocumentToday(params.slug, locals.adminUser!.githubLogin, platform?.env);
      return { saved: true };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Failed to verify document.' });
    }
  },
  configureReview: async ({ params, request, locals, platform }) =>
    handleConfigureReviewAction('document', params.slug, await request.formData(), locals.adminUser!, platform?.env),
  flagReview: async ({ params, request, locals, platform }) =>
    handleFlagReviewAction('document', params.slug, await request.formData(), locals.adminUser!, platform?.env),
  resolveFlag: async ({ request, locals, platform }) =>
    handleResolveFlagAction(await request.formData(), locals.adminUser!, platform?.env),
};
