import { error } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import type { FreshnessResourceType } from '#lib/freshness';
import { loadResourceReview } from '#lib/server/repositories/admin/verification';
import {
  handleConfigureReviewAction,
  handleFlagReviewAction,
  handleResolveFlagAction,
  handleVerifyAction,
} from '#lib/server/review-actions';

const TYPES = new Set<FreshnessResourceType>(['guide', 'document', 'directory', 'calendar_event', 'map_location']);

function resourceFromParams(params: { type: string; id: string }) {
  if (!TYPES.has(params.type as FreshnessResourceType) || !params.id.trim()) return null;
  return { type: params.type as FreshnessResourceType, id: params.id };
}

export const load: PageServerLoad = async ({ params, platform }) => {
  const resource = resourceFromParams(params);
  if (!resource) error(404, 'Resource not found');
  const review = await loadResourceReview(resource.type, resource.id, platform?.env);
  if (!review) error(404, 'Resource not found');
  return { review };
};

export const actions: Actions = {
  verify: async ({ params, request, locals, platform }) => {
    const resource = resourceFromParams(params);
    if (!resource) return { error: 'Missing resource.' };
    return handleVerifyAction(resource.type, resource.id, await request.formData(), locals.adminUser!, platform?.env);
  },
  configureReview: async ({ params, request, locals, platform }) => {
    const resource = resourceFromParams(params);
    if (!resource) return { error: 'Missing resource.' };
    return handleConfigureReviewAction(resource.type, resource.id, await request.formData(), locals.adminUser!, platform?.env);
  },
  flagReview: async ({ params, request, locals, platform }) => {
    const resource = resourceFromParams(params);
    if (!resource) return { error: 'Missing resource.' };
    return handleFlagReviewAction(resource.type, resource.id, await request.formData(), locals.adminUser!, platform?.env);
  },
  resolveFlag: async ({ request, locals, platform }) =>
    handleResolveFlagAction(await request.formData(), locals.adminUser!, platform?.env),
};
