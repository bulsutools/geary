import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { addArticleCategory, deleteArticle, updateArticleCategory } from '#lib/server/repositories/admin';
import { loadAllArticles, loadDynamicCategories } from '#lib/server/repositories/articles';

export const load: PageServerLoad = async ({ platform }) => {
  const [all, dynamicCategories] = await Promise.all([
    loadAllArticles(platform?.env),
    loadDynamicCategories(platform?.env),
  ]);
  const counts = new Map<string, number>();
  for (const a of all) {
    counts.set(a.data.category, (counts.get(a.data.category) ?? 0) + 1);
  }
  const categories = dynamicCategories.map((cat) => ({
    ...cat,
    count: counts.get(cat.slug) ?? 0,
  }));

  return {
    categories,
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
  addCategory: async ({ request, locals, platform }) => {
    const form = await request.formData();
    const title = String(form.get('title') ?? '').trim();
    const icon = String(form.get('icon') ?? '').trim();

    try {
      const created = await addArticleCategory(
        { title, ...(icon ? { icon } : {}) },
        locals.adminUser!.githubLogin,
        platform?.env,
      );
      return { addedCategory: created.title };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Failed to add category' });
    }
  },
  saveCategory: async ({ request, locals, platform }) => {
    const form = await request.formData();
    const currentSlug = String(form.get('currentSlug') ?? '').trim();
    const nextTitle = String(form.get('nextTitle') ?? form.get('nextSlug') ?? '').trim();
    const icon = String(form.get('icon') ?? '').trim();

    try {
      await updateArticleCategory(
        { currentSlug, nextSlug: nextTitle, title: nextTitle, ...(icon ? { icon } : {}) },
        locals.adminUser!.githubLogin,
        platform?.env,
      );
      return { savedCategory: nextTitle };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Failed to update category' });
    }
  },
};
