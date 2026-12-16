import type { RequestHandler } from './$types';
import { CACHE_CONTROL_HEADER } from '#lib/server/cache';
import { loadSearchIndex } from '#lib/server/repositories/articles';

export const GET: RequestHandler = async ({ platform }) => {
  const items = await loadSearchIndex(platform?.env);

  return new Response(JSON.stringify(items), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': CACHE_CONTROL_HEADER,
    },
  });
};
