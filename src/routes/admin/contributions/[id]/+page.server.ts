import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { deleteContribution, getContribution, setContributionStatus } from '#lib/server/repositories/contributions';
import { contributionInboxHref } from '#lib/contribution-review';

export const load: PageServerLoad = async ({ locals, params, platform }) => {
  if (!locals.adminUser) error(401, 'Sign in required');
  const contribution = await getContribution(params.id, platform?.env);
  if (!contribution) error(404, 'Contribution not found');
  return { contribution, canDelete: locals.adminUser.role === 'admin' };
};

export const actions: Actions = {
  updateStatus: async ({ request, params, locals, platform }) => {
    if (!locals.adminUser) error(401, 'Sign in required');
    const form = await request.formData();
    try {
      await setContributionStatus(params.id, String(form.get('status') ?? ''), locals.adminUser.githubLogin, platform?.env);
      return { saved: true };
    } catch {
      return fail(400, { error: 'Could not update this contribution.' });
    }
  },
  delete: async ({ request, params, locals, platform }) => {
    if (locals.adminUser?.role !== 'admin') error(403, 'Only administrators can delete contributions.');
    try {
      await deleteContribution(params.id, locals.adminUser.githubLogin, platform?.env);
    } catch {
      return fail(400, { error: 'Could not delete this contribution.' });
    }
    redirect(303, contributionInboxHref(new URL(request.url).searchParams.get('status'), true));
  },
};
