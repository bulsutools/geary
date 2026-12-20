import type { PageServerLoad } from './$types';
import { DIRECTORY_COLLECTIONS } from '#lib/directory-schema';
import type { CategoryIcon } from '../../data/categories';
import { loadAllDirectoriesFromDb } from '#lib/server/repositories/directories';

export const load: PageServerLoad = async ({ platform }) => {
  const directories = await loadAllDirectoriesFromDb(platform?.env);
  const metaBySlug = new Map(DIRECTORY_COLLECTIONS.map((m) => [m.slug as string, m]));

  return {
    collections: directories
      .filter((dir) => dir.records.length > 0)
      .map((dir) => {
        const meta = metaBySlug.get(dir.slug);
        return {
          slug: dir.slug,
          title: meta?.title ?? dir.title,
          description: meta?.description ?? dir.description,
          icon: (meta?.icon ?? dir.icon) as CategoryIcon,
          recordCount: dir.records.length,
          updatedDate: dir.updatedDate,
        };
      }),
  };
};
