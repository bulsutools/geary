import type { RequestHandler } from './$types';
import { CAMPUS_MAP_DATA_ATTRIBUTION } from '#lib/map-attribution';
import { apiError, apiJson, apiOptions } from '#lib/server/api';
import { logServerError } from '#lib/server/log';
import { loadBuildingById } from '#lib/server/repositories/map';

export const OPTIONS: RequestHandler = () => apiOptions();

export const GET: RequestHandler = async ({ params, platform, url }) => {
  try {
    const building = await loadBuildingById(params.id, platform?.env);
    if (!building) {
      return apiError(`Building not found: ${params.id}`, 404);
    }

    return apiJson({ building, attribution: CAMPUS_MAP_DATA_ATTRIBUTION });
  } catch (err) {
    logServerError(err, { scope: 'api.v1.map.building.GET', route: url.pathname, detail: { id: params.id } });
    return apiError('Map service temporarily unavailable', 503);
  }
};
