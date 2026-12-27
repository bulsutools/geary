import type { RequestHandler } from './$types';
import { apiError, apiJson, apiOptions } from '#lib/server/api';
import {
  buildWeakEtag,
  isDirectoryApiExposed,
  serializeDirectorySummary,
} from '#lib/server/api-directories';
import { logServerError } from '#lib/server/log';
import { loadAllDirectoriesFromDb } from '#lib/server/repositories/directories';

export const OPTIONS: RequestHandler = () => apiOptions();

export const GET: RequestHandler = async ({ platform, url }) => {
  try {
    const directories = (await loadAllDirectoriesFromDb(platform?.env, false))
      .filter(isDirectoryApiExposed)
      .map(serializeDirectorySummary);

    const payload = {
      directories,
      totalCount: directories.length,
    };
    return apiJson(payload, 200, { etag: buildWeakEtag(JSON.stringify(payload)) });
  } catch (err) {
    logServerError(err, { scope: 'api.v1.directories.GET', route: url.pathname });
    return apiError('Directories service temporarily unavailable', 503);
  }
};
