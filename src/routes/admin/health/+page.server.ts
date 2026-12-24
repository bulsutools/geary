import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import type { FreshnessResourceType } from '#lib/freshness';
import { filterHealthQueue, loadResourceHealth } from '#lib/server/resource-health';
import {
  handleConfigureReviewAction,
  handleFlagReviewAction,
  handleResolveFlagAction,
  handleVerifyAction,
} from '#lib/server/review-actions';

const TYPES = new Set(['guide', 'document', 'directory', 'calendar_event', 'map_location']);

export const load: PageServerLoad = async ({ platform, url }) => {
  const health = await loadResourceHealth(platform?.env);
  const page = Number(url.searchParams.get('page') ?? '0');
  const queue = filterHealthQueue(health.queue, {
    query: url.searchParams.get('q') ?? '',
    type: url.searchParams.get('type') ?? 'all',
    status: url.searchParams.get('status') ?? 'all',
    sort: url.searchParams.get('sort') ?? 'priority',
    page: Number.isFinite(page) ? page : 0,
  });
  return {
    health: {
      average: health.average,
      scored: health.scored,
      total: health.total,
      unverified: health.unverified,
      static: health.static,
      approaching: health.approaching,
      overdue: health.overdue,
      critical: health.critical,
      outdated: health.outdated,
      expired: health.expired,
      flagged: health.flagged,
      distribution: health.distribution,
      byType: health.byType,
    },
    queue,
    filters: {
      q: url.searchParams.get('q') ?? '',
      type: url.searchParams.get('type') ?? 'all',
      status: url.searchParams.get('status') ?? 'all',
      sort: url.searchParams.get('sort') ?? 'priority',
    },
  };
};

function resourceFromForm(form: FormData) {
  const type = String(form.get('resourceType') ?? '');
  const id = String(form.get('resourceId') ?? '').trim();
  if (!TYPES.has(type) || !id) return null;
  return { type: type as FreshnessResourceType, id };
}

export const actions: Actions = {
  verify: async ({ request, locals, platform }) => {
    const form = await request.formData();
    const resource = resourceFromForm(form);
    if (!resource || !locals.adminUser) return fail(400, { error: 'Missing resource.' });
    return handleVerifyAction(resource.type, resource.id, form, locals.adminUser, platform?.env);
  },
  configureReview: async ({ request, locals, platform }) => {
    const form = await request.formData();
    const resource = resourceFromForm(form);
    if (!resource || !locals.adminUser) return fail(400, { error: 'Missing resource.' });
    return handleConfigureReviewAction(resource.type, resource.id, form, locals.adminUser, platform?.env);
  },
  flagReview: async ({ request, locals, platform }) => {
    const form = await request.formData();
    const resource = resourceFromForm(form);
    if (!resource || !locals.adminUser) return fail(400, { error: 'Missing resource.' });
    return handleFlagReviewAction(resource.type, resource.id, form, locals.adminUser, platform?.env);
  },
  resolveFlag: async ({ request, locals, platform }) => {
    if (!locals.adminUser) return fail(401, { error: 'Sign in required.' });
    return handleResolveFlagAction(await request.formData(), locals.adminUser, platform?.env);
  },
};
