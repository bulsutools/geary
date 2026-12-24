import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { normalizeCategory } from '../../../../data/categories';
import { getArticleVerifierName, resolveArticleVerification, upsertArticle } from '#lib/server/repositories/admin';
import { loadArticleBySlug, loadDynamicCategories } from '#lib/server/repositories/articles';

function parseSourcesJson(raw: string): Array<{ label: string; url?: string }> {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const load: PageServerLoad = async ({ platform, locals }) => {
  const [dynamicCategories, verifierName] = await Promise.all([
    loadDynamicCategories(platform?.env),
    getArticleVerifierName(locals.adminUser!, platform?.env),
  ]);
  return {
    categories: dynamicCategories.map((c) => c.slug),
    verifierName,
  };
};

export const actions: Actions = {
  default: async ({ request, locals, platform }) => {
    const form = await request.formData();
    const title = String(form.get('title') ?? '');
    const baseSlug = normalizeCategory(title) || `article-${crypto.randomUUID().slice(0, 6)}`;
    let slug = baseSlug;
    let suffix = 2;
    while (await loadArticleBySlug(slug, platform?.env)) {
      slug = `${baseSlug}-${suffix++}`;
    }

    try {
      const verifiedBy = await resolveArticleVerification(String(form.get('verificationAction') ?? 'unchanged'), locals.adminUser!, platform?.env);
      await upsertArticle(
        {
          slug,
          title,
          category: String(form.get('category') ?? ''),
          updatedDate: new Date().toISOString().slice(0, 10),
          sources: parseSourcesJson(String(form.get('sourcesJson') ?? '[]')),
          freshnessMode: String(form.get('freshnessMode') ?? 'auto'),
          verifiedBy,
          body: String(form.get('body') ?? ''),
          isNew: true,
        },
        locals.adminUser!.githubLogin,
        platform?.env,
      );
      if (verifiedBy) {
        const { verifyResource } = await import('#lib/server/repositories/admin/verification');
        await verifyResource('guide', slug, locals.adminUser!.githubLogin, platform?.env, { verifiedBy });
      }
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Failed to create article' });
    }

    redirect(303, `/admin/articles/${slug}?saved=1`);
  },
};
