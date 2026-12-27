import type { RequestHandler } from './$types';
import { apiError, apiJson, apiOptions } from '#lib/server/api';
import {
  buildWeakEtag,
  isDirectoryApiExposed,
  serializeDirectorySchema,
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

    const payload = serializeDirectorySchema(directory);
    return apiJson(payload, 200, { etag: buildWeakEtag(JSON.stringify(payload)) });
  } catch (err) {
    logServerError(err, {
      scope: 'api.v1.directories.schema.GET',
      route: url.pathname,
      detail: { slug: params.slug },
    });
    return apiError('Directories service temporarily unavailable', 503);
  }
};
