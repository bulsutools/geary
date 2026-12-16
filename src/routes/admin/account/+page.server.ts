import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { getAccountProfile, updateAccountProfile } from '#lib/server/repositories/admin';

export const load: PageServerLoad = async ({ locals, platform }) => {
  const profile = await getAccountProfile(locals.adminUser!, platform?.env);
  return { profile };
};

export const actions: Actions = {
  default: async ({ request, locals, platform }) => {
    const form = await request.formData();
    try {
      const profile = await updateAccountProfile(
        locals.adminUser!,
        {
          firstName: String(form.get('firstName') ?? ''),
          lastName: String(form.get('lastName') ?? ''),
          position: String(form.get('position') ?? ''),
        },
        platform?.env,
      );
      return { saved: true, profile };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Failed to save profile' });
    }
  },
};
