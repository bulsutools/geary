import { ACADEMIC_CALENDAR_DIRECTORY_SLUGS, academicCalendarDirectoryRedirect, CAMPUS_MAP_DIRECTORY_SLUGS, campusMapDirectoryRedirect, renamedDirectorySearch, renamedDirectorySlug, universityDocumentsRedirect } from '#lib/directory-collections';
import { loadDocumentBySlugFromDb } from '#lib/server/repositories/documents';
import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import type { DirectorySlug, DirectorySource } from '#lib/directory-schema';
import { clearResourceVerification, loadResourceReview, verifyResource } from '#lib/server/repositories/admin/verification';
import { handleConfigureReviewAction, handleFlagReviewAction, handleResolveFlagAction } from '#lib/server/review-actions';
import {
  deleteDirectoryRecord,
  getArticleVerifierName,
  resolveArticleVerification,
  updateDirectoryCollection,
  saveDirectoryTableRecord,
  verifyDirectoryToday,
} from '#lib/server/repositories/admin';
import { loadDirectoryBySlugFromDb } from '#lib/server/repositories/directories';
import { directoryColumnsSchema } from '#lib/directory-columns';

function collectionSaveError(err: unknown, fallback: string) {
  const cause = err instanceof Error ? err.cause : undefined;
  if (cause instanceof Error && /(?:no such column|has no column named):?\s+(?:directory_collections\.)?["'`]?(?:columns_json|notes|show_entry_details)\b/i.test(cause.message)) {
    return fail(503, { error: 'Apply the directory columns database migration, then try saving again.' });
  }
  return fail(400, { error: err instanceof Error ? err.message : fallback });
}

export const load: PageServerLoad = async ({ params, locals, platform, url }) => {
  if (params.slug === 'university-documents') {
    const record = url.searchParams.get('record');
    const document = record ? await loadDocumentBySlugFromDb(record, platform?.env) : undefined;
    redirect(301, universityDocumentsRedirect(document?.slug, true));
  }
  if (CAMPUS_MAP_DIRECTORY_SLUGS.has(params.slug)) {
    redirect(301, campusMapDirectoryRedirect(url.searchParams.get('record'), true));
  }
  if (ACADEMIC_CALENDAR_DIRECTORY_SLUGS.has(params.slug)) {
    redirect(301, academicCalendarDirectoryRedirect(url.searchParams.get('record'), true));
  }
  const renamed = renamedDirectorySlug(params.slug);
  if (renamed) redirect(301, `/admin/directories/${renamed}${renamedDirectorySearch(params.slug, url)}`);
  const [directory, verifierName, review] = await Promise.all([
    loadDirectoryBySlugFromDb(params.slug, platform?.env, true),
    getArticleVerifierName(locals.adminUser!, platform?.env),
    loadResourceReview('directory', params.slug, platform?.env),
  ]);
  if (!directory) error(404, 'Directory not found');

  return {
    directory,
    verifierName,
    review,
  };
};

export const actions: Actions = {
  saveCollection: async ({ request, params, locals, platform }) => {
    const form = await request.formData();
    const title = String(form.get('title') ?? '');
    const description = String(form.get('description') ?? '');
    const updatedDate = String(form.get('updatedDate') ?? '');
    const sourcesRaw = String(form.get('sourcesJson') ?? '[]');
    const verificationAction = String(form.get('verificationAction') ?? 'unchanged');

    try {
      const sources = JSON.parse(sourcesRaw) as DirectorySource[];
      const resolved = await resolveArticleVerification(
        verificationAction,
        locals.adminUser!,
        platform?.env,
      );
      let verifiedBy: string | null | undefined = resolved;
      if (verifiedBy === undefined) {
        const existing = await loadDirectoryBySlugFromDb(params.slug, platform?.env, true);
        verifiedBy = existing?.verifiedBy ?? null;
      }

      await updateDirectoryCollection(
        {
          slug: params.slug as DirectorySlug,
          title,
          description,
          updatedDate,
          verifiedBy,
          sources,
          icon: String(form.get('icon') ?? ''),
          notes: form.has('notes') ? String(form.get('notes') ?? '') : undefined,
          showEntryDetails: form.has('showEntryDetails'),
        },
        locals.adminUser!.githubLogin,
        platform?.env,
      );
      if (verificationAction === 'verify') {
        await verifyResource('directory', params.slug, locals.adminUser!.githubLogin, platform?.env, { verifiedBy: verifiedBy ?? null });
      } else if (verificationAction === 'remove' || verificationAction === 'clear') {
        await clearResourceVerification('directory', params.slug, locals.adminUser!.githubLogin, platform?.env);
      }
      return { savedCollection: true };
    } catch (err) {
      return collectionSaveError(err, 'Failed to update directory collection.');
    }
  },

  saveColumns: async ({ request, params, locals, platform }) => {
    const form = await request.formData();
    try {
      const columns = directoryColumnsSchema.parse(JSON.parse(String(form.get('columns') ?? 'null')));
      await updateDirectoryCollection({ slug: params.slug, columns }, locals.adminUser!.githubLogin, platform?.env);
      return { savedColumns: true };
    } catch (err) {
      return collectionSaveError(err, 'Failed to update directory columns.');
    }
  },

  verifyToday: async ({ params, locals, platform }) => {
    try {
      await verifyDirectoryToday(
        params.slug as DirectorySlug,
        locals.adminUser!.githubLogin,
        platform?.env,
      );
      return { savedCollection: true };
    } catch (err) {
      return fail(400, {
        error: err instanceof Error ? err.message : 'Failed to verify directory.',
      });
    }
  },
  configureReview: async ({ params, request, locals, platform }) =>
    handleConfigureReviewAction('directory', params.slug, await request.formData(), locals.adminUser!, platform?.env),
  flagReview: async ({ params, request, locals, platform }) =>
    handleFlagReviewAction('directory', params.slug, await request.formData(), locals.adminUser!, platform?.env),
  resolveFlag: async ({ request, locals, platform }) =>
    handleResolveFlagAction(await request.formData(), locals.adminUser!, platform?.env),

  saveRecord: async ({ request, params, locals, platform }) => {
    const form = await request.formData();
    const rawRecord = String(form.get('recordJson') ?? '');
    try {
      const parsed = JSON.parse(rawRecord) as unknown;
      await saveDirectoryTableRecord(
        params.slug as DirectorySlug,
        parsed,
        locals.adminUser!.githubLogin,
        platform?.env,
      );
      return { savedRecord: true };
    } catch (err) {
      return fail(400, {
        error: err instanceof Error ? err.message : 'Failed to save directory record.',
      });
    }
  },

  deleteRecord: async ({ request, params, locals, platform }) => {
    const form = await request.formData();
    const recordId = String(form.get('recordId') ?? '').trim();
    if (!recordId) return fail(400, { error: 'Missing record ID.' });

    try {
      await deleteDirectoryRecord(
        params.slug as DirectorySlug,
        recordId,
        locals.adminUser!.githubLogin,
        platform?.env,
      );
      return { deletedRecord: recordId };
    } catch (err) {
      return fail(400, {
        error: err instanceof Error ? err.message : 'Failed to delete record.',
      });
    }
  },
};
