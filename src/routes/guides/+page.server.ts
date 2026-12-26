import type { PageServerLoad } from './$types';
import { buildSearchIndex } from '#lib/server/markdown';
import { loadAllArticles, loadDynamicCategories } from '#lib/server/repositories/articles';

export const load: PageServerLoad = async ({ platform }) => {
  const [allArticles, categories] = await Promise.all([
    loadAllArticles(platform?.env),
    loadDynamicCategories(platform?.env),
  ]);
  const dates = new Map(allArticles.map((article) => [article.slug, article.data.updatedDate.toISOString()]));
  return {
    categories,
    articles: buildSearchIndex(allArticles).map((article) => ({
      ...article,
      updatedDate: dates.get(article.slug) ?? '',
    })),
  };
};
