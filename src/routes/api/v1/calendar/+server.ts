import type { RequestHandler } from './$types';
import { filterCalendarEvents, isValidCalendarMonth } from '#lib/calendar';
import {
  CALENDAR_CATEGORY_MAP,
  type CalendarApiResponse,
  type CalendarCategory,
} from '#lib/calendar-types';
import { apiError, apiJson, apiOptions } from '#lib/server/api';
import { logServerError } from '#lib/server/log';
import { loadCalendarDataset } from '#lib/server/repositories/calendar';

export const OPTIONS: RequestHandler = () => apiOptions();

export const GET: RequestHandler = async ({ url, platform }) => {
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

  try {
    const dataset = await loadCalendarDataset(platform?.env);
    const q = url.searchParams.get('q') ?? '';
    let events =
      categories.length > 0 || q.trim()
        ? filterCalendarEvents(dataset.events, q, categories)
        : dataset.events;

    if (month) {
      events = events.filter((event) => event.month === month);
    }

    const payload: CalendarApiResponse = {
      meta: dataset.meta,
      categories: dataset.categories,
      events,
    };

    return apiJson(payload);
  } catch (err) {
    logServerError(err, { scope: 'api.v1.calendar.GET', route: url.pathname });
    return apiError('Calendar service temporarily unavailable', 503);
  }
};
