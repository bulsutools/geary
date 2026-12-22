import type { PageServerLoad } from './$types';
import { buildDynamicCategories } from '../../data/categories';
import { buildSearchIndex } from '#lib/server/markdown';
import { loadAllArticles } from '#lib/server/repositories/articles';

export const load: PageServerLoad = async ({ platform }) => {
  const allArticles = await loadAllArticles(platform?.env);
  const dates = new Map(allArticles.map((article) => [article.slug, article.data.updatedDate.toISOString()]));
  return {
    categories: buildDynamicCategories(allArticles),
    articles: buildSearchIndex(allArticles).map((article) => ({
      ...article,
      updatedDate: dates.get(article.slug) ?? '',
    })),
  };
};
