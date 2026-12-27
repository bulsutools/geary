import type { RequestHandler } from './$types';
import { apiCachedJson, apiError, apiOptions, checkApiRateLimit, matchEdgeCache } from '#lib/server/api';
import {
  isDirectoryApiExposed,
  serializeDirectorySchema,
} from '#lib/server/api-directories';
import { logServerError } from '#lib/server/log';
import { loadDirectoryBySlugFromDb } from '#lib/server/repositories/directories';

export const OPTIONS: RequestHandler = () => apiOptions();

export const GET: RequestHandler = async ({ params, platform, url, request, getClientAddress }) => {
  const limited = checkApiRateLimit(request, 'v1', getClientAddress);
  if (limited) return limited;
  const cached = await matchEdgeCache(request);
  if (cached) return cached;
  try {
    const directory = await loadDirectoryBySlugFromDb(params.slug, platform?.env, false);
    if (!directory || !isDirectoryApiExposed(directory)) {
      return apiError(`Directory not found: ${params.slug}`, 404);
    }

    const payload = serializeDirectorySchema(directory);
    return apiCachedJson(payload, request);
  } catch (err) {
    logServerError(err, {
      scope: 'api.v1.directories.schema.GET',
      route: url.pathname,
      detail: { slug: params.slug },
    });
    return apiError('Directories service temporarily unavailable', 503);
  }
};
