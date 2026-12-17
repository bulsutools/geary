import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { listContributionSummaries } from '#lib/server/repositories/contributions';

export const load: PageServerLoad = async ({ locals, platform, url }) => {
  if (!locals.adminUser) error(401, 'Sign in required');
  return { contributions: await listContributionSummaries(platform?.env), deleted: url.searchParams.get('deleted') === '1' };
};
