import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import type { DirectorySlug, DirectorySource } from '#lib/directory-schema';
import { getArticleFreshness } from '#lib/freshness';
import {
  deleteDirectoryRecord,
  getArticleVerifierName,
  resolveArticleVerification,
  updateDirectoryCollection,
  upsertDirectoryRecord,
  verifyDirectoryToday,
} from '#lib/server/repositories/admin';
import { loadDirectoryBySlugFromDb } from '#lib/server/repositories/directories';

export const load: PageServerLoad = async ({ params, locals, platform }) => {
  const [directory, verifierName] = await Promise.all([
    loadDirectoryBySlugFromDb(params.slug, platform?.env),
    getArticleVerifierName(locals.adminUser!, platform?.env),
  ]);
  if (!directory) error(404, 'Directory not found');

  return {
    directory,
    verifierName,
    freshness: getArticleFreshness({
      updatedDate: directory.updatedDate,
      category:
        directory.slug === 'bulsu-programs'
          ? 'academics'
          : directory.slug === 'bulsu-offices'
            ? 'campus'
            : 'organizations',
      body: '',
      freshnessMode: 'time-sensitive',
    }),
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
        const existing = await loadDirectoryBySlugFromDb(params.slug, platform?.env);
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
        },
        locals.adminUser!.githubLogin,
        platform?.env,
      );
      return { savedCollection: true };
    } catch (err) {
      return fail(400, {
        error: err instanceof Error ? err.message : 'Failed to update directory collection.',
      });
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

  saveRecord: async ({ request, params, locals, platform }) => {
    const form = await request.formData();
    const rawRecord = String(form.get('recordJson') ?? '');
    try {
      const parsed = JSON.parse(rawRecord) as unknown;
      await upsertDirectoryRecord(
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
