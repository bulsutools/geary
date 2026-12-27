import type { RequestHandler } from './$types';
import { requestOrigin } from '#lib/seo-runtime';
import { CACHE_CONTROL_HEADER } from '#lib/server/cache';

export const GET: RequestHandler = ({ url }) => {
  const baseUrl = requestOrigin(url ?? new URL('https://geary.bulsu.tools'));
  const sitemapUrl = new URL('sitemap.xml', baseUrl).href;
  const llmsUrl = new URL('llms.txt', baseUrl).href;
  const body = `User-agent: *\nAllow: /\nDisallow: /admin\n\nSitemap: ${sitemapUrl}\n# LLM index: ${llmsUrl}\n`;

  return new Response(body, {
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': CACHE_CONTROL_HEADER,
    },
  });
};
