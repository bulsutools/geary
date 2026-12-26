import { loadGuideCardResources } from '#lib/server/guide-card-resolution';
import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { upsertArticle } from '#lib/server/repositories/admin';
import { loadArticleBySlug, loadDynamicCategories } from '#lib/server/repositories/articles';
import { loadReviewStateForEntity, markEntityVerified } from '#lib/server/repositories/freshness';
import { evaluateFreshness } from '#lib/freshness';

function parseSourcesJson(raw: string): Array<{ label: string; url?: string }> {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const load: PageServerLoad = async ({ params, url, platform }) => {
  const [article, dynamicCategories, review] = await Promise.all([
    loadArticleBySlug(params.slug, platform?.env),
    loadDynamicCategories(platform?.env),
    loadReviewStateForEntity(`guide:${params.slug}`, platform?.env).catch(() => null),
  ]);
  if (!article) error(404, 'Article not found');
  const updatedDate = article.data.updatedDate.toISOString().slice(0, 10);

  return {
    cardResources: await loadGuideCardResources(article.html, platform?.env).catch(() => []),
    saved: url.searchParams.get('saved') === '1',
    categories: dynamicCategories.map((c) => ({ slug: c.slug, title: c.title })),
    freshness: evaluateFreshness({
      verifiedAt: review?.verifiedAt,
      updatedDate,
      intervalDays: review?.reviewIntervalDays,
      domain: 'guide',
    }),
    article: {
      slug: article.slug,
      title: article.data.title,
      category: article.data.category,
      source: article.data.source,
      sourceUrl: article.data.sourceUrl,
      sources: article.data.sources,
      updatedDate,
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
  markVerified: async ({ params, locals, platform }) => {
    try {
      const saved = await markEntityVerified({
        entityId: `guide:${params.slug}`,
        actor: locals.adminUser!.githubLogin,
        domain: 'guide',
        summary: `Marked student guide "${params.slug}" still accurate`,
        env: platform?.env,
      });
      return { verified: true, verifiedAt: saved.verifiedAt };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Failed to mark guide verified' });
    }
  },
};

