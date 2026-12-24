import { loadGuideCardResources } from '#lib/server/guide-card-resolution';
import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { getArticleVerifierName, resolveArticleVerification, upsertArticle } from '#lib/server/repositories/admin';
import { loadArticleBySlug, loadDynamicCategories } from '#lib/server/repositories/articles';
import { loadResourceReview, verifyResource } from '#lib/server/repositories/admin/verification';
import { handleConfigureReviewAction, handleFlagReviewAction, handleResolveFlagAction } from '#lib/server/review-actions';

function parseSourcesJson(raw: string): Array<{ label: string; url?: string }> {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const load: PageServerLoad = async ({ params, url, platform, locals }) => {
  const [article, dynamicCategories, verifierName, review] = await Promise.all([
    loadArticleBySlug(params.slug, platform?.env),
    loadDynamicCategories(platform?.env),
    getArticleVerifierName(locals.adminUser!, platform?.env),
    loadResourceReview('guide', params.slug, platform?.env),
  ]);
  if (!article) error(404, 'Article not found');

  return {
    cardResources: await loadGuideCardResources(article.html, platform?.env).catch(() => []),
    saved: url.searchParams.get('saved') === '1',
    categories: dynamicCategories.map((c) => c.slug),
    verifierName,
    review,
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
      const verificationAction = String(form.get('verificationAction') ?? 'unchanged');
      const verifiedBy = await resolveArticleVerification(verificationAction, locals.adminUser!, platform?.env);
      await upsertArticle(
        {
          slug: params.slug,
          title: String(form.get('title') ?? ''),
          category: String(form.get('category') ?? ''),
          updatedDate: new Date().toISOString().slice(0, 10),
          sources: parseSourcesJson(String(form.get('sourcesJson') ?? '[]')),
          freshnessMode: String(form.get('freshnessMode') ?? 'auto'),
          verifiedBy,
          body: String(form.get('body') ?? ''),
        },
        locals.adminUser!.githubLogin,
        platform?.env,
      );
      if (verificationAction === 'verify') {
        await verifyResource('guide', params.slug, locals.adminUser!.githubLogin, platform?.env, { verifiedBy: verifiedBy ?? null });
      } else if (verificationAction === 'remove' || verificationAction === 'clear') {
        const { clearResourceVerification } = await import('#lib/server/repositories/admin/verification');
        await clearResourceVerification('guide', params.slug, locals.adminUser!.githubLogin, platform?.env);
      }
      return { saved: true };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Failed to save article' });
    }
  },
  verify: async ({ params, request, locals, platform }) => {
    const { handleVerifyAction } = await import('#lib/server/review-actions');
    return handleVerifyAction('guide', params.slug, await request.formData(), locals.adminUser!, platform?.env);
  },
  configureReview: async ({ params, request, locals, platform }) =>
    handleConfigureReviewAction('guide', params.slug, await request.formData(), locals.adminUser!, platform?.env),
  flagReview: async ({ params, request, locals, platform }) =>
    handleFlagReviewAction('guide', params.slug, await request.formData(), locals.adminUser!, platform?.env),
  resolveFlag: async ({ request, locals, platform }) =>
    handleResolveFlagAction(await request.formData(), locals.adminUser!, platform?.env),
};
