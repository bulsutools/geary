import type { RequestHandler } from './$types';
import { CAMPUS_MAP_DATA_ATTRIBUTION } from '#lib/map-attribution';
import { apiCachedJson, apiError, apiOptions, checkApiRateLimit, matchEdgeCache } from '#lib/server/api';
import { logServerError } from '#lib/server/log';
import { loadBuildingById } from '#lib/server/repositories/map';

export const OPTIONS: RequestHandler = () => apiOptions();

export const GET: RequestHandler = async ({ params, platform, url, request, getClientAddress }) => {
  const limited = checkApiRateLimit(request, 'v1', getClientAddress);
  if (limited) return limited;
  const cached = await matchEdgeCache(request);
  if (cached) return cached;
  try {
    const building = await loadBuildingById(params.id, platform?.env);
    if (!building) {
      return apiError(`Building not found: ${params.id}`, 404);
    }

    return apiCachedJson({ building, attribution: CAMPUS_MAP_DATA_ATTRIBUTION }, request);
  } catch (err) {
    logServerError(err, { scope: 'api.v1.map.building.GET', route: url.pathname, detail: { id: params.id } });
    return apiError('Map service temporarily unavailable', 503);
  }
};
