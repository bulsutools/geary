import { publicDirectoryRelationships } from '#lib/server/directories/public-relations';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ fetch, platform }) => {
  try {
    const response = await fetch('/api/v1/calendar');
    if (!response.ok) return { calendar: null, relationships: {} };
    const calendar = await response.json() as import('#lib/calendar-types').CalendarApiResponse;
    return { calendar, relationships: await publicDirectoryRelationships(platform?.env) };
  } catch {
    return { calendar: null, relationships: {} };
  }
};
