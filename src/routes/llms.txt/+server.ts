import type { RequestHandler } from './$types';
import { requestOrigin } from '#lib/seo-runtime';
import { isDirectoryApiExposed } from '#lib/server/api-directories';
import { LONG_CACHE_HEADERS } from '#lib/server/cache';
import { getDb } from '#lib/server/db';
import { logServerError } from '#lib/server/log';
import { loadSearchIndex } from '#lib/server/repositories/articles';
import { loadDirectoryApiMetaFromDb } from '#lib/server/repositories/directories';
import { loadAllDocumentsFromDb } from '#lib/server/repositories/documents';
import { loadMapDataset } from '#lib/server/repositories/map';

function sanitizeText(value: string, maxLength = 220): string {
  const cleaned = value
    .replace(/\s+/g, ' ')
    .replace(/\[/g, '(')
    .replace(/\]/g, ')')
    .trim();
  if (cleaned.length <= maxLength) return cleaned;
  return `${cleaned.slice(0, maxLength - 3).trimEnd()}...`;
}

function abs(origin: URL, path: string): string {
  return new URL(path, origin).href;
}

export const GET: RequestHandler = async ({ url, platform }) => {
  try {
    const origin = requestOrigin(url ?? new URL('https://geary.bulsu.tools'));
    const db = await getDb(platform?.env);
    const [guides, documents, directoryMeta, mapDataset] = await Promise.all([
      loadSearchIndex(platform?.env, db),
      loadAllDocumentsFromDb(platform?.env, db),
      loadDirectoryApiMetaFromDb(platform?.env, db),
      loadMapDataset(platform?.env, db),
    ]);

    const exposedDirectories = directoryMeta.filter(isDirectoryApiExposed);

    const lines: string[] = [
      '# Geary',
      '',
      '> Unofficial, student-managed information portal for Bulacan State University (BulSU). Always verify time-sensitive fees, schedules, and forms directly with the concerned university office.',
      '',
      'Geary brings BulSU student guides, document checklists, directories, academic calendars, and interactive campus maps into one place. All public API endpoints are read-only and unauthenticated. Original content and data are licensed under CC BY 4.0, OpenStreetMap-derived campus map data under ODbL 1.0, and software under Apache-2.0.',
      '',
      '## Core pages',
      '',
      `- [Home](${abs(origin, '/')}): Overview and unified search across guides, documents, directories, events, and campuses`,
      `- [Student guides](${abs(origin, '/guides')}): Step-by-step student handbook articles`,
      `- [Documents](${abs(origin, '/documents')}): Requirements, steps, and issuing offices for common BulSU documents`,
      `- [Directories](${abs(origin, '/directories')}): Searchable reference tables for programs, offices, and student groups`,
      `- [Academic calendar](${abs(origin, '/calendar')}): University dates, deadlines, holidays, and events`,
      `- [Campus map](${abs(origin, '/map')}): Interactive 2D maps for Main and satellite BulSU campuses`,
      `- [Geary API](${abs(origin, '/api')}): Documentation and interactive explorer for the public v1 JSON API`,
      `- [About](${abs(origin, '/about')}): Project background, disclaimer, and attribution`,
      `- [Contribute](${abs(origin, '/contribute')}): Submit corrections or updates to Geary`,
      '',
      '## Public API and machine-readable data',
      '',
      `- [Directories API](${abs(origin, '/api/v1/directories')}): JSON catalog of exposed directories with schema and entry endpoints`,
      `- [Calendar API](${abs(origin, '/api/v1/calendar')}): JSON academic calendar dataset with category, month, and query filters`,
      `- [Campus map API](${abs(origin, '/api/v1/map')}): JSON campus map dataset supporting campus, q, category, and building filters`,
      `- [Full guide corpus](${abs(origin, '/corpus.json')}): Full Markdown bodies and metadata for all published student guides`,
      `- [Search index](${abs(origin, '/search-index.json')}): Unified JSON search index across all public resources`,
      `- [Sitemap](${abs(origin, '/sitemap.xml')}): Canonical XML sitemap of public pages`,
    ];

    if (mapDataset.campuses.length > 0) {
      lines.push('', '## Campuses', '');
      for (const campus of mapDataset.campuses) {
        const isMain = campus.id === 'main';
        const webHref = isMain ? abs(origin, '/map') : abs(origin, `/map?campus=${encodeURIComponent(campus.id)}`);
        const apiHref = isMain
          ? abs(origin, '/api/v1/map')
          : abs(origin, `/api/v1/map?campus=${encodeURIComponent(campus.id)}`);
        const detail = campus.municipality ? sanitizeText(campus.municipality, 80) : 'BulSU campus';
        lines.push(`- [${sanitizeText(campus.name, 100)}](${webHref}): ${detail} ([API](${apiHref}))`);
      }
    }

    if (exposedDirectories.length > 0) {
      lines.push('', '## Directories', '');
      for (const dir of exposedDirectories) {
        const webHref = abs(origin, `/directories/${encodeURIComponent(dir.slug)}`);
        const apiHref = abs(origin, `/api/v1/directories/${encodeURIComponent(dir.slug)}`);
        const desc = sanitizeText(dir.description, 160);
        lines.push(`- [${sanitizeText(dir.title, 100)}](${webHref}): ${desc} (${dir.recordCount} entries, [API](${apiHref}))`);
      }
    }

    if (documents.length > 0) {
      lines.push('', '## Documents', '');
      for (const doc of documents) {
        const href = abs(origin, `/documents/${encodeURIComponent(doc.slug)}`);
        const desc = doc.shortDescription ? sanitizeText(doc.shortDescription, 180) : 'Requirements and steps';
        lines.push(`- [${sanitizeText(doc.name, 120)}](${href}): ${desc}`);
      }
    }

    if (guides.length > 0) {
      lines.push('', '## Student guides', '');
      for (const guide of guides) {
        const href = abs(origin, `/guides/${encodeURIComponent(guide.slug)}`);
        const category = sanitizeText(guide.categoryLabel, 60);
        const preview = guide.preview ? sanitizeText(guide.preview, 160) : '';
        lines.push(`- [${sanitizeText(guide.title, 120)}](${href}): ${preview ? `${category}. ${preview}` : category}`);
      }
    }

    lines.push(
      '',
      '## Optional',
      '',
      `- [Terms](${abs(origin, '/terms')}): Terms of use and campus map data attribution`,
      `- [Privacy](${abs(origin, '/privacy')}): Privacy policy`,
      `- [robots.txt](${abs(origin, '/robots.txt')}): Crawler directives`,
      '',
    );

    return new Response(lines.join('\n'), {
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        ...LONG_CACHE_HEADERS,
      },
    });
  } catch (err) {
    logServerError(err, { scope: 'llms-txt.GET', route: url.pathname });
    return new Response('Service temporarily unavailable', {
      status: 503,
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'retry-after': '30',
        'cache-control': 'no-store',
      },
    });
  }
};
