import type { PageServerLoad } from './$types';
import { mapResourceActions } from '#lib/server/resource-integrations';

export const load: PageServerLoad = async ({ platform }) => ({
  resourceActions: await mapResourceActions(platform?.env),
});
