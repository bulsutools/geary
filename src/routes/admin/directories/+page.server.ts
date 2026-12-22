import type { PageServerLoad } from './$types';
import { getArticleFreshness } from '#lib/freshness';
import { structuredCollection } from '#lib/directory-collections';
import { listUnresolvedLegacyRelationships } from '#lib/server/directories/relationships';
import { loadAllDirectoriesFromDb } from '#lib/server/repositories/directories';

export const load: PageServerLoad = async ({ platform }) => {
  const [dirs, unresolvedLegacy] = await Promise.all([
    loadAllDirectoriesFromDb(platform?.env, true),
    listUnresolvedLegacyRelationships(platform?.env),
  ]);
  return {
    unresolvedLegacy,
    directories: dirs.map((dir) => ({
      slug: dir.slug,
      title: dir.title,
      description: dir.description,
      recordCount: dir.records.length,
      isEssential: Boolean(structuredCollection(dir.slug)),
      updatedDate: dir.updatedDate.toISOString().slice(0, 10),
      verifiedBy: dir.verifiedBy ?? null,
      freshness: getArticleFreshness({
        updatedDate: dir.updatedDate,
        category:
          dir.slug === 'bulsu-programs-ay-2027-2028'
            ? 'academics'
            : dir.slug === 'satellite-campus-offices'
              ? 'campus'
              : 'organizations',
        body: '',
        freshnessMode: 'time-sensitive',
      }),
    })),
  };
};
