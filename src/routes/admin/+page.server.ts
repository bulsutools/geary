import type { PageServerLoad } from './$types';
import { loadAdminWorkspaceOverview } from '#lib/server/admin-overview';
import { loadNeedsReviewCount } from '#lib/server/repositories/freshness';

export const load: PageServerLoad = async ({ locals, platform }) => {
  const [overview, needsReviewCount] = await Promise.all([
    loadAdminWorkspaceOverview(platform?.env, locals.adminUser?.role === 'admin'),
    loadNeedsReviewCount(platform?.env).catch(() => null),
  ]);
  return { ...overview, needsReviewCount };
};
