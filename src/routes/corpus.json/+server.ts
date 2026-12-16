import type { RequestHandler } from './$types';
import { CACHE_HEADERS } from '#lib/server/cache';
import { buildDynamicCategories } from '../../data/categories';
import { loadAllArticles } from '#lib/server/repositories/articles';
import { resolveArticleSources } from '#lib/articles';

export const GET: RequestHandler = async ({ platform }) => {
  const allArticles = await loadAllArticles(platform?.env);
  const categories = buildDynamicCategories(allArticles);
  const categoryBySlug = new Map(categories.map((category) => [category.slug, category]));

  const articles = allArticles.map((article) => {
    const categoryMeta = categoryBySlug.get(article.data.category);

    return {
      slug: article.slug,
      title: article.data.title,
      category: article.data.category,
      categoryLabel: categoryMeta?.title ?? article.data.category,
      updatedDate: article.data.updatedDate.toISOString(),
      preview: article.preview,
      sources: resolveArticleSources(article.data),
      content: article.body,
    };
  });

  return new Response(JSON.stringify({ categories, articles }), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      ...CACHE_HEADERS,
    },
  });
};
