import { loadGuideCardResources } from '#lib/server/guide-card-resolution';
import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { getArticleVerifierName, resolveArticleVerification, upsertArticle, verifyArticleToday } from '#lib/server/repositories/admin';
import { loadArticleBySlug, loadDynamicCategories } from '#lib/server/repositories/articles';

function parseSourcesJson(raw: string): Array<{ label: string; url?: string }> {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const load: PageServerLoad = async ({ params, url, platform, locals }) => {
  const [article, dynamicCategories, verifierName] = await Promise.all([
    loadArticleBySlug(params.slug, platform?.env),
    loadDynamicCategories(platform?.env),
    getArticleVerifierName(locals.adminUser!, platform?.env),
  ]);
  if (!article) error(404, 'Article not found');

  return {
    cardResources: await loadGuideCardResources(article.html, platform?.env).catch(() => []),
    saved: url.searchParams.get('saved') === '1',
    categories: dynamicCategories.map((c) => c.slug),
    verifierName,
    article: {
      slug: article.slug,
      title: article.data.title,
      category: article.data.category,
      source: article.data.source,
      sourceUrl: article.data.sourceUrl,
      sources: article.data.sources,
      updatedDate: article.data.updatedDate.toISOString().slice(0, 10),
      freshnessMode: article.freshnessMode ?? 'auto',
      verifiedBy: article.verifiedBy ?? null,
      body: article.body,
    },
  };
};

export const actions: Actions = {
  save: async ({ params, request, locals, platform }) => {
    const form = await request.formData();
    try {
      await upsertArticle(
        {
          slug: params.slug,
          title: String(form.get('title') ?? ''),
          category: String(form.get('category') ?? ''),
          updatedDate: new Date().toISOString().slice(0, 10),
          sources: parseSourcesJson(String(form.get('sourcesJson') ?? '[]')),
          freshnessMode: String(form.get('freshnessMode') ?? 'auto'),
          verifiedBy: await resolveArticleVerification(String(form.get('verificationAction') ?? 'unchanged'), locals.adminUser!, platform?.env),
          body: String(form.get('body') ?? ''),
        },
        locals.adminUser!.githubLogin,
        platform?.env,
      );
      return { saved: true };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Failed to save article' });
    }
  },
  verify: async ({ params, locals, platform }) => {
    try {
      await verifyArticleToday(params.slug, locals.adminUser!.githubLogin, platform?.env);
      return { saved: true };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Failed to verify article' });
    }
  },
};
