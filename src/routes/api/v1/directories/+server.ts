import type { RequestHandler } from './$types';
import { apiCachedJson, apiError, apiOptions, checkApiRateLimit } from '#lib/server/api';
import {
  isDirectoryApiExposed,
  serializeDirectorySummary,
} from '#lib/server/api-directories';
import { logServerError } from '#lib/server/log';
import { loadAllDirectoriesFromDb } from '#lib/server/repositories/directories';

export const OPTIONS: RequestHandler = () => apiOptions();

export const GET: RequestHandler = async ({ platform, url, request, getClientAddress }) => {
  const limited = checkApiRateLimit(request, 'v1', getClientAddress);
  if (limited) return limited;
  try {
    const directories = (await loadAllDirectoriesFromDb(platform?.env, false))
      .filter(isDirectoryApiExposed)
      .map(serializeDirectorySummary);

    return apiCachedJson({ directories, totalCount: directories.length }, request);
  } catch (err) {
    logServerError(err, { scope: 'api.v1.directories.GET', route: url.pathname });
    return apiError('Directories service temporarily unavailable', 503);
  }
};
