import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import {
  deleteAdminUser,
  listAdminUsers,
  upsertAdminUser,
} from '#lib/server/repositories/admin';

export const load: PageServerLoad = async ({ locals, platform }) => {
  if (locals.adminUser?.role !== 'admin') {
    error(403, 'Admin role required');
  }
  return {
    users: await listAdminUsers(platform?.env),
  };
};

export const actions: Actions = {
  save: async ({ request, locals, platform }) => {
    if (locals.adminUser?.role !== 'admin') return fail(403, { error: 'Forbidden' });
    const form = await request.formData();
    const githubLogin = String(form.get('githubLogin') ?? '');
    const role = String(form.get('role') ?? 'editor') === 'admin' ? 'admin' : 'editor';

    try {
      await upsertAdminUser(githubLogin, role, locals.adminUser.githubLogin, platform?.env);
      return { saved: true };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Failed to save user' });
    }
  },
  delete: async ({ request, locals, platform }) => {
    if (locals.adminUser?.role !== 'admin') return fail(403, { error: 'Forbidden' });
    const form = await request.formData();
    try {
      await deleteAdminUser(
        String(form.get('githubLogin') ?? ''),
        locals.adminUser.githubLogin,
        platform?.env,
      );
      return { deleted: true };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Failed to remove user' });
    }
  },
};
