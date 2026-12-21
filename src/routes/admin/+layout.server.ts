import type { LayoutServerLoad } from './$types';
import { countNewContributions } from '#lib/server/repositories/contributions';

export const load: LayoutServerLoad = ({ locals, platform }) => {
  return {
    adminUser: locals.adminUser ?? null,
    newContributions: locals.adminUser ? countNewContributions(platform?.env).catch(() => 0) : 0,
  };
};
