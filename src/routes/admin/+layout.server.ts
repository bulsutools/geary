import type { LayoutServerLoad } from './$types';
import { countNewContributions } from '#lib/server/repositories/contributions';

export const load: LayoutServerLoad = async ({ locals, platform }) => {
  return {
    adminUser: locals.adminUser ?? null,
    newContributions: locals.adminUser ? await countNewContributions(platform?.env) : 0,
  };
};
