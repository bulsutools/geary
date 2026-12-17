import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { formatArticleDate } from '#lib/articles';
import { getArticleFreshness } from '#lib/freshness';
import { buildBreadcrumbJsonLd } from '#lib/seo';
import { requestOrigin } from '#lib/seo-runtime';
import { loadDirectoryBySlug } from '../../../content/directories';

export const load: PageServerLoad = ({ params, url }) => {
  const directory = loadDirectoryBySlug(params.slug);
  if (!directory) {
    error(404, 'Directory not found');
  }

  const baseOrigin = requestOrigin(url);
  const directoryUrl = new URL(`/directories/${directory.slug}`, baseOrigin).href;
  const updatedDate = new Date(directory.updatedDate);

  const categories = [...new Set(directory.records.map((r) => r.category).filter((c): c is string => Boolean(c)))].sort(
    (a, b) => a.localeCompare(b),
  );

  const collegeMap = new Map<string, string>();
  for (const record of directory.records) {
    if (record.college && !collegeMap.has(record.college.abbr)) {
      collegeMap.set(record.college.abbr, record.college.name);
    }
  }
  const colleges = [...collegeMap.entries()]
    .map(([abbr, name]) => ({ abbr, name }))
    .sort((a, b) => a.abbr.localeCompare(b.abbr));

  return {
    directory,
    categories,
    colleges,
    directoryUrl,
    formattedDate: formatArticleDate(updatedDate),
    freshness: getArticleFreshness({
      updatedDate,
      category: 'organizations',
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
