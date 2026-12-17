import { error, redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { buildBreadcrumbJsonLd } from '#lib/seo';
import { requestOrigin } from '#lib/seo-runtime';
import { buildDynamicCategories } from '../../../data/categories';
import { loadAllArticles } from '#lib/server/repositories/articles';

export const load: PageServerLoad = async ({ params, url, platform }) => {
  const allArticles = await loadAllArticles(platform?.env);
  const category = buildDynamicCategories(allArticles).find((c) => c.slug === params.slug);
  if (!category) {
    if (params.slug === 'documents') {
      redirect(301, '/documents');
    }
    if (params.slug === 'certifications') {
      redirect(301, '/documents?category=certifications');
    }
    error(404, 'Category not found');
  }
  const articles = allArticles
    .filter((entry) => entry.data.category === category.slug)
    .sort((a, b) => a.data.title.localeCompare(b.data.title))
    .map((article) => ({
      slug: article.slug,
      title: article.data.title,
      preview: article.preview,
    }));

  const baseOrigin = requestOrigin(url);
  const canonicalUrl = new URL(`/categories/${category.slug}`, baseOrigin).href;
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: 'Home', url: new URL('/', baseOrigin).href },
    { name: 'Articles', url: new URL('/articles', baseOrigin).href },
    { name: category.title },
  ]);

  return {
    activeCategory: category.slug,
    category,
    articles,
    canonicalUrl,
    breadcrumbJsonLd,
  };
};
