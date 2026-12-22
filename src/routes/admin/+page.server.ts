import type { PageServerLoad } from './$types';
import { loadAdminWorkspaceOverview } from '#lib/server/admin-overview';

export const load: PageServerLoad = ({ locals, platform }) =>
  loadAdminWorkspaceOverview(platform?.env, locals.adminUser?.role === 'admin');
