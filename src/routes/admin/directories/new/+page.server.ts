import { fail, redirect } from '@sveltejs/kit';
import type { Actions } from './$types';
import type { CategoryIcon } from '../../../../data/categories';
import { createDirectoryCollection } from '#lib/server/repositories/admin';

export const actions: Actions = {
  create: async ({ request, locals, platform }) => {
    const form = await request.formData();
    const title = String(form.get('title') ?? '');
    const slug = String(form.get('slug') ?? '');
    const description = String(form.get('description') ?? '');
    const icon = String(form.get('icon') ?? 'document') as CategoryIcon;
    const sourceLabel = String(form.get('sourceLabel') ?? '').trim();
    const sourceUrl = String(form.get('sourceUrl') ?? '').trim();

    try {
      const createdSlug = await createDirectoryCollection(
        {
          slug,
          title,
          description,
          icon,
          sources: [
            {
              label: sourceLabel || 'BulSU Official Directory',
              ...(sourceUrl ? { url: sourceUrl } : {}),
            },
          ],
        },
        locals.adminUser!.githubLogin,
        platform?.env,
      );
      redirect(303, `/admin/directories/${createdSlug}`);
    } catch (err) {
      if (err && typeof err === 'object' && 'status' in err && 'location' in err) throw err;
      return fail(400, {
        error: err instanceof Error ? err.message : 'Failed to create directory.',
      });
    }
  },
};
