import { managedDirectoryLinks } from '#lib/server/public-relationships';
import { getTurnstileKeys } from '#lib/server/turnstile';
import { error } from '@sveltejs/kit';
import { existingGuideSlugs, officeDirectoryActions } from '#lib/server/resource-integrations';
import type { PageServerLoad } from './$types';
import { formatArticleDate } from '#lib/articles';
import { getArticleFreshness } from '#lib/freshness';
import { buildBreadcrumbJsonLd } from '#lib/seo';
import { requestOrigin } from '#lib/seo-runtime';
import { loadDirectoryBySlugFromDb } from '#lib/server/repositories/directories';

export const load: PageServerLoad = async ({ params, url, platform }) => {
  const directory = await loadDirectoryBySlugFromDb(params.slug, platform?.env);
  if (!directory) {
    error(404, 'Directory not found');
  }

  const baseOrigin = requestOrigin(url);
  const directoryUrl = new URL(`/directories/${directory.slug}`, baseOrigin).href;
  const updatedDate = new Date(directory.updatedDate);

  const collegeMap = new Map<string, string>();
  if (!('isCustom' in directory) && (directory.slug === 'student-organizations' || directory.slug === 'bulsu-programs')) {
    for (const record of directory.records) {
      if (record.college && !collegeMap.has(record.college.abbr)) {
        collegeMap.set(record.college.abbr, record.college.name);
      }
    }
  }
  const colleges = [...collegeMap.entries()]
    .map(([abbr, name]) => ({ abbr, name }))
    .sort((a, b) => a.abbr.localeCompare(b.abbr));

  const categories =
    !('isCustom' in directory) && directory.slug === 'student-organizations'
      ? [...new Set(directory.records.map((r) => r.category).filter((c): c is string => Boolean(c)))].sort((a, b) =>
          a.localeCompare(b),
        )
      : [];

  const campuses =
    !('isCustom' in directory) && (directory.slug === 'bulsu-programs' || directory.slug === 'bulsu-offices')
      ? [...new Set(directory.records.map((r) => r.campus))].sort((a, b) => {
          if (a === 'Malolos' || a === 'Main Campus') return -1;
          if (b === 'Malolos' || b === 'Main Campus') return 1;
          return a.localeCompare(b);
        })
      : [];

  return {
    turnstileSiteKey: getTurnstileKeys(platform?.env).siteKey,
    directory,
    procedureLinks: await managedDirectoryLinks(directory.slug, platform?.env).catch(() => []) ?? (
      directory.slug === 'student-organizations'
      && (await existingGuideSlugs(['bulsu-student-organizations-guide'], platform?.env)).size > 0
        ? [{ href: '/guides/bulsu-student-organizations-guide', label: 'How to join or start a student organization', destination: 'guide' as const }]
        : []
    ),
    officeActions: !('isCustom' in directory) && directory.slug === 'bulsu-offices'
      ? await officeDirectoryActions(directory.records, platform?.env) : {},
    categories,
    campuses,
    colleges,
    directoryUrl,
    formattedDate: formatArticleDate(updatedDate),
    freshness: getArticleFreshness({
      updatedDate,
      category:
        directory.slug === 'bulsu-programs'
          ? 'academics'
          : directory.slug === 'bulsu-offices'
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
