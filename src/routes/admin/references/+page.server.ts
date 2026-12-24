import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { inspectAcreEntity, loadAcreMonitoring, rebuildAcreIndex, reindexResource } from '#lib/server/directories/acre';
import { listUnresolvedLegacyRelationships } from '#lib/server/directories/relationships';
import { invalidatePublicCaches } from '#lib/server/cache-purge';

export const load: PageServerLoad = async ({ url, platform }) => {
  const entity = url.searchParams.get('entity')?.trim() ?? '';
  const [monitoring, unresolvedLegacy, inspection] = await Promise.all([
    loadAcreMonitoring(platform?.env),
    listUnresolvedLegacyRelationships(platform?.env),
    entity ? inspectAcreEntity(entity, platform?.env) : Promise.resolve(null),
  ]);
  return { monitoring, unresolvedLegacy, entity, inspection };
};

export const actions: Actions = {
  reindex: async ({ request, locals, platform }) => {
    if (!locals.adminUser) return fail(401, { error: 'Sign in required.' });
    const form = await request.formData();
    const entityId = String(form.get('entityId') ?? '').trim();
    if (!entityId) return fail(400, { error: 'Choose a resource to reindex.' });
    try {
      await reindexResource(entityId, platform?.env);
      await invalidatePublicCaches(platform?.env);
      return { reindexed: entityId };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Could not reindex this resource.' });
    }
  },
  rebuild: async ({ locals, platform }) => {
    if (!locals.adminUser) return fail(401, { error: 'Sign in required.' });
    try {
      const result = await rebuildAcreIndex(platform?.env);
      await invalidatePublicCaches(platform?.env);
      return { rebuilt: result.indexed, failures: result.failures.length };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Could not rebuild the reference index.' });
    }
  },
};
