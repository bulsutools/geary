import type { PageServerLoad } from './$types';
import { getAdminOverview } from '#lib/server/repositories/admin';

export const load: PageServerLoad = async ({ platform }) => {
  return getAdminOverview(platform?.env);
};
