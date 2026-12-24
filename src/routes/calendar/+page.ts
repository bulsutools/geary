import type { PageLoad } from './$types';
import type { CalendarApiResponse } from '#lib/calendar-types';

export const load: PageLoad = async ({ fetch, data }) => {
  if (data.calendar) return { calendar: data.calendar, relationships: data.relationships, turnstileSiteKey: data.turnstileSiteKey };
  const response = await fetch('/api/v1/calendar');
  if (!response.ok) {
    throw new Error(`Failed to load academic calendar (${response.status})`);
  }
  const calendar: CalendarApiResponse = await response.json();
  return { calendar, relationships: data.relationships, turnstileSiteKey: data.turnstileSiteKey };
};
