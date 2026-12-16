import type { LayoutServerLoad } from './$types';
import { requestOrigin } from '#lib/seo-runtime';
import { CACHE_HEADERS } from '#lib/server/cache';
import { loadDynamicCategories } from '#lib/server/repositories/articles';

export const load: LayoutServerLoad = async ({ url, setHeaders, platform }) => {
  setHeaders(url.pathname.replace(/\/+$/, '') === '/booths' ? { 'cache-control': 'no-store' } : CACHE_HEADERS);

  return {
    siteOrigin: requestOrigin(url).href,
    categories: await loadDynamicCategories(platform?.env),
  };
};
