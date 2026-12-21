import type { PageServerLoad } from './$types';
import type { CategoryIcon } from '../../data/categories';
import { loadAllDirectoriesFromDb } from '#lib/server/repositories/directories';

export const load: PageServerLoad = async ({ platform }) => {
  const directories = await loadAllDirectoriesFromDb(platform?.env);
  return {
    collections: directories
      .filter((dir) => dir.records.length > 0)
      .map(({ slug, title, description, icon, records, updatedDate }) => ({
        slug, title, description, icon: icon as CategoryIcon, recordCount: records.length, updatedDate,
      })),
  };
};
