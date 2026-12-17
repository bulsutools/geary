import type { RequestHandler } from './$types';
import { requestOrigin } from '#lib/seo-runtime';
import { CACHE_CONTROL_HEADER } from '#lib/server/cache';
import { loadAllArticles } from '#lib/server/repositories/articles';
import { loadAllDocumentsFromDb } from '#lib/server/repositories/documents';
import { loadAllDirectoriesFromDb } from '#lib/server/repositories/directories';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export const GET: RequestHandler = async ({ url, platform }) => {
  const origin = requestOrigin(url);
  const [articles, allDocuments, allDirectories] = await Promise.all([
    loadAllArticles(platform?.env),
    loadAllDocumentsFromDb(platform?.env),
    loadAllDirectoriesFromDb(platform?.env),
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
      lastmod: dir.updatedDate.toISOString(),
    });
  }

  for (const article of articles) {
    entries.push({
      loc: new URL(`/guides/${article.slug}`, origin).href,
      lastmod: article.data.updatedDate.toISOString(),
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
      'cache-control': CACHE_CONTROL_HEADER,
    },
  });
};
