import type { RequestHandler } from './$types';
import { filterCalendarEvents, isValidCalendarMonth } from '#lib/calendar';
import {
  ACADEMIC_CALENDAR_META,
  CALENDAR_CATEGORIES,
  CALENDAR_CATEGORY_MAP,
  type CalendarApiResponse,
  type CalendarCategory,
} from '#lib/calendar-types';
import { apiError, apiJson, apiOptions } from '#lib/server/api';
import { ACADEMIC_CALENDAR_EVENTS } from '#lib/server/data/academic-calendar';

export const OPTIONS: RequestHandler = () => apiOptions();

export const GET: RequestHandler = ({ url }) => {
  const rawCategories = url.searchParams
    .getAll('category')
    .flatMap((v) => v.split(','))
    .map((v) => v.trim())
    .filter(Boolean);

  const categories: CalendarCategory[] = [];
  for (const cat of rawCategories) {
    if (!(cat in CALENDAR_CATEGORY_MAP)) {
      return apiError(`Invalid category: ${cat}`, 400);
    }
    categories.push(cat as CalendarCategory);
  }

  const month = url.searchParams.get('month')?.trim() ?? '';
  if (month && !isValidCalendarMonth(month)) {
    return apiError(`Invalid month: ${month}`, 400);
  }

  const q = url.searchParams.get('q') ?? '';
  let events =
    categories.length > 0 || q.trim()
      ? filterCalendarEvents(ACADEMIC_CALENDAR_EVENTS, q, categories)
      : ACADEMIC_CALENDAR_EVENTS;

  if (month) {
    events = events.filter((event) => event.month === month);
  }

  const payload: CalendarApiResponse = {
    meta: ACADEMIC_CALENDAR_META,
    categories: CALENDAR_CATEGORIES,
    events,
  };

  return apiJson(payload);
};
