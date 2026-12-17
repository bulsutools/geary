import type { PageServerLoad } from './$types';
import { DIRECTORY_COLLECTIONS } from '#lib/directory-schema';
import { loadAllDirectories } from '../../content/directories';

export const load: PageServerLoad = () => {
  const directories = loadAllDirectories();
  const countBySlug = new Map(directories.map((dir) => [dir.slug, dir.records.length]));

  return {
    collections: DIRECTORY_COLLECTIONS.filter((meta) => (countBySlug.get(meta.slug) ?? 0) > 0).map((meta) => ({
      ...meta,
      recordCount: countBySlug.get(meta.slug) ?? 0,
    })),
  };
};
