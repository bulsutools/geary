import type { PageServerLoad } from './$types';
import { getAdminOverview } from '#lib/server/repositories/admin';

export const load: PageServerLoad = async ({ locals, platform }) => {
  const isAdmin = locals.adminUser?.role === 'admin';
  const overview = await getAdminOverview(platform?.env, { contentOnly: !isAdmin });
  return {
    ...overview,
    isAdmin,
  };
};
