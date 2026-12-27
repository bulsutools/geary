import type { RequestHandler } from './$types';
import { searchCampusLocations } from '#lib/map-search';
import { CAMPUS_MAP_DATA_ATTRIBUTION } from '#lib/map-attribution';
import {
  LOCATION_CATEGORY_LABELS,
  type LocationCategory,
  type MapApiResponse,
} from '#lib/map-types';
import { apiCachedJson, apiError, apiOptions, checkApiRateLimit, matchEdgeCache, MAX_API_QUERY_LENGTH } from '#lib/server/api';
import { logServerError } from '#lib/server/log';
import { CampusNotFoundError, loadMapDataset } from '#lib/server/repositories/map';

export const OPTIONS: RequestHandler = () => apiOptions();

export const GET: RequestHandler = async ({ url, platform, request, getClientAddress }) => {
  const limited = checkApiRateLimit(request, 'v1', getClientAddress);
  if (limited) return limited;
  const cached = await matchEdgeCache(request);
  if (cached) return cached;

  const rawCategory = url.searchParams.get('category')?.trim() ?? '';
  let category: LocationCategory | 'all' = 'all';
  if (rawCategory) {
    if (!(rawCategory in LOCATION_CATEGORY_LABELS)) {
      return apiError(`Invalid category: ${rawCategory}`, 400);
    }
    category = rawCategory as LocationCategory;
  }

  const q = url.searchParams.get('q')?.trim() ?? '';
  if (q.length > MAX_API_QUERY_LENGTH) {
    return apiError(`Search query too long (max ${MAX_API_QUERY_LENGTH} characters).`, 400);
  }

  const campusId = url.searchParams.get('campus')?.trim() || 'main';

  try {
    const dataset = await loadMapDataset(platform?.env, undefined, campusId);
    const buildingId = url.searchParams.get('building')?.trim() ?? '';

    let buildings = dataset.buildings;
    if (buildingId) {
      buildings = buildings.filter((b) => b.id === buildingId);
    }
    if (q || category !== 'all') {
      const matchedIds = new Set(searchCampusLocations(buildings, q, category).map((m) => m.buildingId));
      buildings = buildings.filter((b) => matchedIds.has(b.id));
    }

    const payload: MapApiResponse = {
      ...dataset,
      buildings,
    };

    return apiCachedJson({ ...payload, attribution: CAMPUS_MAP_DATA_ATTRIBUTION }, request);
  } catch (err) {
    if (err instanceof CampusNotFoundError) {
      return apiError(err.message, 404);
    }
    logServerError(err, { scope: 'api.v1.map.GET', route: url.pathname });
    return apiError('Map service temporarily unavailable', 503);
  }
};
