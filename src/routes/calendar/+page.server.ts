import { managedCalendarActions } from '#lib/server/public-relationships';
import type { PageServerLoad } from './$types';
import { applicableCalendarActions, calendarGuideActions } from '#lib/server/calendar-integrations';

export const load: PageServerLoad = async ({ fetch, platform }) => {
  try {
    const response = await fetch('/api/v1/calendar');
    if (!response.ok) return { calendar: null, guideActions: {} };
    const calendar = await response.json() as import('#lib/calendar-types').CalendarApiResponse;
    const managed = await managedCalendarActions(calendar, platform?.env).catch(() => ({}));
    return { calendar, guideActions: managed ?? applicableCalendarActions(calendar, await calendarGuideActions(platform?.env)) };
  } catch {
    return { calendar: null, guideActions: {} };
  }
};
