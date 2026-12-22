import type { PageServerLoad } from './$types';
import { publicDirectoryRelationships } from '#lib/server/directories/public-relations';
import { loadCalendarDataset } from '#lib/server/repositories/calendar';
export { actions } from '#lib/server/directories/event-actions';

export const load: PageServerLoad = async ({ platform }) => {
  const [dataset, relationships] = await Promise.all([
    loadCalendarDataset(platform?.env, true),
    publicDirectoryRelationships(platform?.env),
  ]);
  return { ...dataset, relationships };
};
