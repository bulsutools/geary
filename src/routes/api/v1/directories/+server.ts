import type { RequestHandler } from './$types';
import { apiCachedJson, apiError, apiOptions, checkApiRateLimit, matchEdgeCache } from '#lib/server/api';
import {
  isDirectoryApiExposed,
  serializeDirectoryMetaSummary,
} from '#lib/server/api-directories';
import { logServerError } from '#lib/server/log';
import { loadDirectoryApiMetaFromDb } from '#lib/server/repositories/directories';

export const OPTIONS: RequestHandler = () => apiOptions();

export const GET: RequestHandler = async ({ platform, url, request, getClientAddress }) => {
  const limited = checkApiRateLimit(request, 'v1', getClientAddress);
  if (limited) return limited;
  const cached = await matchEdgeCache(request);
  if (cached) return cached;
  try {
    const directories = (await loadDirectoryApiMetaFromDb(platform?.env))
      .filter(isDirectoryApiExposed)
      .map(serializeDirectoryMetaSummary);

    return apiCachedJson({ directories, totalCount: directories.length }, request);
  } catch (err) {
    logServerError(err, { scope: 'api.v1.directories.GET', route: url.pathname });
    return apiError('Directories service temporarily unavailable', 503);
  }
};
