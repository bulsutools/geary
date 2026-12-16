import type { RequestHandler } from './$types';
import { apiError, apiJson, apiOptions } from '#lib/server/api';
import { CAMPUS_BUILDINGS } from '#lib/server/data/campus-map';

export const OPTIONS: RequestHandler = () => apiOptions();

export const GET: RequestHandler = ({ params }) => {
  const building = CAMPUS_BUILDINGS.find((b) => b.id === params.id);
  if (!building) {
    return apiError(`Building not found: ${params.id}`, 404);
  }

  return apiJson({ building });
};
