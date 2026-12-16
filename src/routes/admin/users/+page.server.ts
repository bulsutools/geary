import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import {
  createEditorInvite,
  deleteAdminUser,
  deleteEditorUser,
  listAdminUsers,
  listEditorUsers,
  listPendingEditorInvites,
  revokeEditorInvite,
  upsertAdminUser,
} from '#lib/server/repositories/admin';

export const load: PageServerLoad = async ({ locals, platform }) => {
  if (locals.adminUser?.role !== 'admin') {
    error(403, 'Admin role required');
  }
  const [admins, editors, invites] = await Promise.all([
    listAdminUsers(platform?.env),
    listEditorUsers(platform?.env),
    listPendingEditorInvites(platform?.env),
  ]);
  return { admins, editors, invites };
};

export const actions: Actions = {
  addAdmin: async ({ request, locals, platform }) => {
    if (locals.adminUser?.role !== 'admin') return fail(403, { error: 'Forbidden' });
    const form = await request.formData();
    const githubLogin = String(form.get('githubLogin') ?? '');
    try {
      await upsertAdminUser(githubLogin, locals.adminUser.githubLogin, platform?.env);
      return { savedAdmin: true };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Failed to add admin' });
    }
  },
  deleteAdmin: async ({ request, locals, platform }) => {
    if (locals.adminUser?.role !== 'admin') return fail(403, { error: 'Forbidden' });
    const form = await request.formData();
    try {
      await deleteAdminUser(
        String(form.get('githubLogin') ?? ''),
        locals.adminUser.githubLogin,
        platform?.env,
      );
      return { deletedAdmin: true };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Failed to remove admin' });
    }
  },
  inviteEditor: async ({ request, locals, platform, url }) => {
    if (locals.adminUser?.role !== 'admin') return fail(403, { error: 'Forbidden' });
    const form = await request.formData();
    const email = String(form.get('email') ?? '');
    try {
      const invite = await createEditorInvite(email, locals.adminUser.githubLogin, platform?.env);
      const inviteUrl = new URL(`/admin/invite/${invite.rawToken}`, url.origin).href;
      return { inviteUrl, inviteEmail: invite.email };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Failed to create invite' });
    }
  },
  revokeInvite: async ({ request, locals, platform }) => {
    if (locals.adminUser?.role !== 'admin') return fail(403, { error: 'Forbidden' });
    const form = await request.formData();
    try {
      await revokeEditorInvite(
        String(form.get('id') ?? ''),
        locals.adminUser.githubLogin,
        platform?.env,
      );
      return { revokedInvite: true };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Failed to revoke invite' });
    }
  },
  deleteEditor: async ({ request, locals, platform }) => {
    if (locals.adminUser?.role !== 'admin') return fail(403, { error: 'Forbidden' });
    const form = await request.formData();
    try {
      await deleteEditorUser(
        String(form.get('id') ?? ''),
        locals.adminUser.githubLogin,
        platform?.env,
      );
      return { deletedEditor: true };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Failed to remove editor' });
    }
  },
};
