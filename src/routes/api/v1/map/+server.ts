import type { RequestHandler } from './$types';
import { searchCampusLocations } from '#lib/map-search';
import {
  CAMPUS_MAP_VIEWBOX,
  LOCATION_CATEGORY_LABELS,
  SHOW_CAMPUS_2,
  type LocationCategory,
  type MapApiResponse,
} from '#lib/map-types';
import { apiError, apiJson, apiOptions } from '#lib/server/api';
import {
  CAMPUS_2_PATHS,
  CAMPUS_BUILDINGS,
  CAMPUS_GATES,
  CAMPUS_PARKS,
  CAMPUS_PATHS,
  CAMPUS_PERIMETER_PATH,
} from '#lib/server/data/campus-map';

export const OPTIONS: RequestHandler = () => apiOptions();

export const GET: RequestHandler = ({ url }) => {
  const rawCategory = url.searchParams.get('category')?.trim() ?? '';
  let category: LocationCategory | 'all' = 'all';
  if (rawCategory) {
    if (!(rawCategory in LOCATION_CATEGORY_LABELS)) {
      return apiError(`Invalid category: ${rawCategory}`, 400);
    }
    category = rawCategory as LocationCategory;
  }

  const q = url.searchParams.get('q')?.trim() ?? '';
  const buildingId = url.searchParams.get('building')?.trim() ?? '';

  let buildings = CAMPUS_BUILDINGS;
  if (buildingId) {
    buildings = buildings.filter((b) => b.id === buildingId);
  }
  if (q || category !== 'all') {
    const matchedIds = new Set(searchCampusLocations(buildings, q, category).map((m) => m.buildingId));
    buildings = buildings.filter((b) => matchedIds.has(b.id));
  }

  const payload: MapApiResponse = {
    showCampus2: SHOW_CAMPUS_2,
    viewBox: CAMPUS_MAP_VIEWBOX,
    categoryLabels: LOCATION_CATEGORY_LABELS,
    perimeterPath: CAMPUS_PERIMETER_PATH,
    paths: CAMPUS_PATHS,
    campus2Paths: CAMPUS_2_PATHS,
    parks: CAMPUS_PARKS,
    gates: CAMPUS_GATES,
    buildings,
  };

  return apiJson(payload);
};
