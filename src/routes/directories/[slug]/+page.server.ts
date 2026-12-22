import { renamedDirectorySlug } from '#lib/directory-collections';
import { loadLocationOfficeContacts, publicDirectoryRelationships, type LocationOfficeContact } from '#lib/server/directories/public-relations';
import { getTurnstileKeys } from '#lib/server/turnstile';
import { error, redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { renderDirectoryNotes } from '#lib/server/markdown';
import { formatArticleDate } from '#lib/articles';
import { getArticleFreshness } from '#lib/freshness';
import { buildBreadcrumbJsonLd } from '#lib/seo';
import { requestOrigin } from '#lib/seo-runtime';
import { loadDirectoryBySlugFromDb } from '#lib/server/repositories/directories';

export const load: PageServerLoad = async ({ params, url, platform }) => {
  const renamed = renamedDirectorySlug(params.slug);
  if (renamed) redirect(301, `/directories/${renamed}${url.search}`);
  if (params.slug === 'bulsu-offices') {
    redirect(301, `/directories/satellite-campus-offices${url.search}`);
  }
  const directory = await loadDirectoryBySlugFromDb(params.slug, platform?.env);
  if (!directory) {
    error(404, 'Directory not found');
  }

  const baseOrigin = requestOrigin(url);
  const directoryUrl = new URL(`/directories/${directory.slug}`, baseOrigin).href;
  const updatedDate = new Date(directory.updatedDate);

  const [relationships, officeContacts] = await Promise.all([
    publicDirectoryRelationships(platform?.env),
    directory.slug === 'campus-map-directory' ? loadLocationOfficeContacts(platform?.env) : Promise.resolve<Record<string, LocationOfficeContact[]>>({}),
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
