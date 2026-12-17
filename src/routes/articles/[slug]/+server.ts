import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { loadLegacyArticleToDocumentSlug } from '#lib/server/repositories/documents';
import { loadLegacyArticleToDirectorySlug } from '#lib/server/repositories/directories';

export const GET: RequestHandler = async ({ params, platform }) => {
  const [migratedDocumentSlug, migratedDirectorySlug] = await Promise.all([
    loadLegacyArticleToDocumentSlug(params.slug, platform?.env),
    loadLegacyArticleToDirectorySlug(params.slug, platform?.env),
  ]);
  if (migratedDocumentSlug) {
    redirect(301, `/documents/${migratedDocumentSlug}`);
  }
  if (migratedDirectorySlug) {
    redirect(301, `/directories/${migratedDirectorySlug}`);
  }
  redirect(301, `/guides/${params.slug}`);
};
