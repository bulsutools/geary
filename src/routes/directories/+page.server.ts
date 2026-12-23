import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import type { CategoryIcon } from '../../data/categories';
import { logServerError } from '#lib/server/log';
import { loadDirectorySummariesFromDb } from '#lib/server/repositories/directories';

export const load: PageServerLoad = async ({ platform, url }) => {
  try {
    const summaries = await loadDirectorySummariesFromDb(platform?.env);
    return {
      collections: summaries
        .filter((dir) => dir.recordCount > 0)
        .map(({ slug, title, description, icon, recordCount, updatedDate }) => ({
          slug,
          title,
          description,
          icon: icon as CategoryIcon,
          recordCount,
          updatedDate,
        })),
    };
  } catch (err) {
    logServerError(err, { scope: 'directories.load', route: url.pathname });
    error(503, 'Directories are temporarily unavailable. Please try again shortly.');
  }
};
