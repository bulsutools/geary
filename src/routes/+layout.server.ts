import type { LayoutServerLoad } from './$types';
import { requestOrigin } from '#lib/seo-runtime';
import { CACHE_HEADERS } from '#lib/server/cache';

export const load: LayoutServerLoad = async ({ url, setHeaders, locals }) => {
  const isBooths = url.pathname.replace(/\/+$/, '') === '/booths';
  setHeaders(
    locals.adminUser
      ? { 'cache-control': 'private, no-store' }
      : isBooths
        ? { 'cache-control': 'no-store' }
        : CACHE_HEADERS,
  );

  return {
    siteOrigin: requestOrigin(url).href,
    adminUser: locals.adminUser ?? null,
  };
};
