import type { RequestHandler } from './$types';
import { requestOrigin } from '#lib/seo-runtime';
import { LONG_CACHE_HEADERS } from '#lib/server/cache';
import { getDb } from '#lib/server/db';
import { logServerError } from '#lib/server/log';
import { loadArticleSitemapEntries } from '#lib/server/repositories/articles';
import { loadDocumentSitemapEntries } from '#lib/server/repositories/documents';
import { loadDirectorySitemapEntries } from '#lib/server/repositories/directories';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export const GET: RequestHandler = async ({ url, platform }) => {
  try {
    const origin = requestOrigin(url);
    const db = await getDb(platform?.env);
    const [articles, allDocuments, allDirectories] = await Promise.all([
      loadArticleSitemapEntries(platform?.env, db),
      loadDocumentSitemapEntries(platform?.env, db),
      loadDirectorySitemapEntries(platform?.env, db),
    ]);

    const staticPaths = ['/', '/guides', '/documents', '/directories', '/calendar', '/map', '/about', '/contribute', '/terms', '/privacy'];
    const entries: Array<{ loc: string; lastmod?: string }> = [];

    for (const path of staticPaths) {
      entries.push({ loc: new URL(path, origin).href });
    }

    for (const doc of allDocuments) {
      entries.push({
        loc: new URL(`/documents/${doc.slug}`, origin).href,
        lastmod: new Date(doc.updatedDate).toISOString(),
      });
    }

    for (const dir of allDirectories) {
      entries.push({
        loc: new URL(`/directories/${dir.slug}`, origin).href,
        lastmod: new Date(dir.updatedDate).toISOString(),
      });
    }

    for (const article of articles) {
      entries.push({
        loc: new URL(`/guides/${article.slug}`, origin).href,
        lastmod: new Date(article.updatedDate).toISOString(),
      });
    }

    const urlsXml = entries
      .map((entry) =>
        entry.lastmod
          ? `  <url><loc>${escapeXml(entry.loc)}</loc><lastmod>${escapeXml(entry.lastmod)}</lastmod></url>`
          : `  <url><loc>${escapeXml(entry.loc)}</loc></url>`,
      )
      .join('\n');

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlsXml}\n</urlset>\n`;

    return new Response(xml, {
      headers: {
        'content-type': 'application/xml; charset=utf-8',
        ...LONG_CACHE_HEADERS,
      },
    });
  } catch (err) {
    logServerError(err, { scope: 'sitemap.GET', route: url.pathname });
    return new Response('Service temporarily unavailable', {
      status: 503,
      headers: { 'retry-after': '30', 'cache-control': 'no-store' },
    });
  }
};
