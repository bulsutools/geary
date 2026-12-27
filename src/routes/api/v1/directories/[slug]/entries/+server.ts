import type { RequestHandler } from './$types';
import { apiError, apiJson, apiOptions } from '#lib/server/api';
import {
  buildWeakEtag,
  isDirectoryApiExposed,
  parseDirectoryQueryParams,
  serializeDirectoryDetail,
} from '#lib/server/api-directories';
import { logServerError } from '#lib/server/log';
import { loadDirectoryBySlugFromDb } from '#lib/server/repositories/directories';

export const OPTIONS: RequestHandler = () => apiOptions();

export const GET: RequestHandler = async ({ params, platform, url }) => {
  try {
    const directory = await loadDirectoryBySlugFromDb(params.slug, platform?.env, false);
    if (!directory || !isDirectoryApiExposed(directory)) {
      return apiError(`Directory not found: ${params.slug}`, 404);
    }

    const parsed = parseDirectoryQueryParams(url, directory);
    if (!parsed.ok) {
      return apiError(parsed.error, 400);
    }

    const detail = serializeDirectoryDetail(directory, parsed.options);
    const payload = {
      slug: detail.slug,
      entryCount: detail.entryCount,
      totalCount: detail.totalCount,
      limit: detail.limit,
      offset: detail.offset,
      entries: detail.entries,
    };
    return apiJson(payload, 200, { etag: buildWeakEtag(JSON.stringify(payload)) });
  } catch (err) {
    logServerError(err, {
      scope: 'api.v1.directories.entries.GET',
      route: url.pathname,
      detail: { slug: params.slug },
    });
    return apiError('Directories service temporarily unavailable', 503);
  }
};
