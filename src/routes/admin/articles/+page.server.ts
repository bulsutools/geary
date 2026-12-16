import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { deleteArticle } from '#lib/server/repositories/admin';
import { loadAllArticles } from '#lib/server/repositories/articles';

export const load: PageServerLoad = async ({ platform }) => {
  const all = await loadAllArticles(platform?.env);
  return {
    articles: all.map((a) => ({
      slug: a.slug,
      title: a.data.title,
      category: a.data.category,
      updatedDate: a.data.updatedDate.toISOString().slice(0, 10),
    })),
  };
};

export const actions: Actions = {
  delete: async ({ request, locals, platform }) => {
    const form = await request.formData();
    const slug = String(form.get('slug') ?? '').trim();
    if (!slug) return fail(400, { error: 'Missing slug' });

    try {
      await deleteArticle(slug, locals.adminUser!.githubLogin, platform?.env);
      return { deleted: slug };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Failed to delete article' });
    }
  },
};
