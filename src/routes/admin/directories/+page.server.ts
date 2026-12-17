import type { PageServerLoad } from './$types';
import { getArticleFreshness } from '#lib/freshness';
import { loadAllDirectoriesFromDb } from '#lib/server/repositories/directories';

export const load: PageServerLoad = async ({ platform }) => {
  const dirs = await loadAllDirectoriesFromDb(platform?.env);
  return {
    directories: dirs.map((dir) => ({
      slug: dir.slug,
      title: dir.title,
      description: dir.description,
      recordCount: dir.records.length,
      updatedDate: dir.updatedDate.toISOString().slice(0, 10),
      verifiedBy: dir.verifiedBy ?? null,
      freshness: getArticleFreshness({
        updatedDate: dir.updatedDate,
        category:
          dir.slug === 'bulsu-programs'
            ? 'academics'
            : dir.slug === 'bulsu-offices'
              ? 'campus'
              : 'organizations',
        body: '',
        freshnessMode: 'time-sensitive',
      }),
    })),
  };
};
