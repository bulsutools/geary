import { loadLocationOfficeContacts, publicDirectoryRelationships, type LocationOfficeContact } from '#lib/server/directories/public-relations';
import { getTurnstileKeys } from '#lib/server/turnstile';
import { error, redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { formatArticleDate } from '#lib/articles';
import { getArticleFreshness } from '#lib/freshness';
import { buildBreadcrumbJsonLd } from '#lib/seo';
import { requestOrigin } from '#lib/seo-runtime';
import { loadDirectoryBySlugFromDb } from '#lib/server/repositories/directories';

export const load: PageServerLoad = async ({ params, url, platform }) => {
  if (params.slug === 'bulsu-offices') {
    redirect(301, `/directories/satellite-campus-offices${url.search}`);
  }
  if (params.slug === 'academic-events') {
    redirect(301, `/directories/academic-calendar-events${url.search}`);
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
    directory.slug === 'main-campus-locations' ? loadLocationOfficeContacts(platform?.env) : Promise.resolve<Record<string, LocationOfficeContact[]>>({}),
  ]);

  return {
    turnstileSiteKey: getTurnstileKeys(platform?.env).siteKey,
    relationships,
    officeContacts,
    directory,
    directoryUrl,
    formattedDate: formatArticleDate(updatedDate),
    freshness: getArticleFreshness({
      updatedDate,
      category:
        directory.slug === 'bulsu-programs'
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
