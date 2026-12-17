import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { LEGACY_ARTICLE_TO_DOCUMENT_SLUG } from '../../../content/documents';
import { LEGACY_ARTICLE_TO_DIRECTORY_SLUG } from '../../../content/directories';

export const GET: RequestHandler = ({ params }) => {
  const migratedDocumentSlug = LEGACY_ARTICLE_TO_DOCUMENT_SLUG.get(params.slug);
  if (migratedDocumentSlug) {
    redirect(301, `/documents/${migratedDocumentSlug}`);
  }
  const migratedDirectorySlug = LEGACY_ARTICLE_TO_DIRECTORY_SLUG.get(params.slug);
  if (migratedDirectorySlug) {
    redirect(301, `/directories/${migratedDirectorySlug}`);
  }
  redirect(301, `/guides/${params.slug}`);
};
