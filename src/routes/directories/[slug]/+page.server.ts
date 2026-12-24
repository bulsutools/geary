import { universityDocumentsRedirect } from '#lib/directory-collections';
import { renamedDirectorySlug } from '#lib/directory-collections';
import {
  loadLocationOfficeContacts,
  loadPublicRelationshipsForEntities,
  type LocationOfficeContact,
} from '#lib/server/directories/public-relations';
import { getTurnstileKeys } from '#lib/server/turnstile';
import { error, redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { renderDirectoryNotes } from '#lib/server/markdown';
import { formatArticleDate } from '#lib/articles';
import { getArticleFreshness } from '#lib/freshness';
import { buildBreadcrumbJsonLd } from '#lib/seo';
import { requestOrigin } from '#lib/seo-runtime';
import { getDb } from '#lib/server/db';
import { logServerError } from '#lib/server/log';
import { loadDirectoryBySlugFromDb } from '#lib/server/repositories/directories';
import { loadDocumentBySlugFromDb } from '#lib/server/repositories/documents';

export const load: PageServerLoad = async ({ params, url, platform }) => {
  const renamed = renamedDirectorySlug(params.slug);
  if (renamed) redirect(301, `/directories/${renamed}${url.search}`);
  if (params.slug === 'university-documents') {
    const record = url.searchParams.get('record');
    const document = record ? await loadDocumentBySlugFromDb(record, platform?.env) : undefined;
    redirect(301, universityDocumentsRedirect(document?.slug, false));
  }
  if (params.slug === 'bulsu-offices') {
    redirect(301, `/directories/satellite-campus-offices${url.search}`);
  }

  let db;
  let directory;
  try {
    db = await getDb(platform?.env);
    directory = await loadDirectoryBySlugFromDb(params.slug, platform?.env, false, db);
  } catch (err) {
    logServerError(err, { scope: 'directories.detail.load', route: url.pathname });
    error(503, 'This directory is temporarily unavailable. Please try again shortly.');
  }
  if (!directory) {
    error(404, 'Directory not found');
  }

  const baseOrigin = requestOrigin(url);
  const directoryUrl = new URL(`/directories/${directory.slug}`, baseOrigin).href;
  const updatedDate = new Date(directory.updatedDate);

  const ownerIds = directory.records.map(
    (record) => directory.recordIdentities?.[record.id] ?? `record:${directory.slug}:${record.id}`,
  );

  const [relationships, officeContacts] = await Promise.all([
    loadPublicRelationshipsForEntities(ownerIds, platform?.env, db).catch((err) => {
      logServerError(err, { scope: 'directories.detail.relationships', route: url.pathname });
      return {} as Record<string, import('#lib/resource-links').ResourceAction[]>;
    }),
    directory.slug === 'campus-map-directory'
      ? loadLocationOfficeContacts(platform?.env, db).catch((err) => {
          logServerError(err, { scope: 'directories.detail.officeContacts', route: url.pathname });
          return {} as Record<string, LocationOfficeContact[]>;
        })
      : Promise.resolve<Record<string, LocationOfficeContact[]>>({}),
  ]);

  return {
    turnstileSiteKey: getTurnstileKeys(platform?.env).siteKey,
    relationships,
    officeContacts,
    directory,
    notesHtml: directory.notes?.trim() ? renderDirectoryNotes(directory.notes) : '',
    directoryUrl,
    formattedDate: formatArticleDate(updatedDate),
    freshness: getArticleFreshness({
      updatedDate,
      category:
        directory.slug === 'bulsu-programs-ay-2027-2028'
          ? 'academics'
          : directory.slug === 'satellite-campus-offices'
            ? 'campus'
            : 'organizations',
      body: '',
      freshnessMode: 'time-sensitive',
    }),
    jsonLd: [
      buildBreadcrumbJsonLd([
        { name: 'Home', url: new URL('/', baseOrigin).href },
        { name: 'Directories', url: new URL('/directories', baseOrigin).href },
        { name: directory.title },
      ]),
    ],
  };
};
