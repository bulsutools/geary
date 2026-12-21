import type { PageServerLoad } from './$types';
import { calendarMonths } from '#lib/calendar';
import { loadCalendarDataset } from '#lib/server/repositories/calendar';
export { actions } from '#lib/server/directories/event-actions';

export const load: PageServerLoad = async ({ platform }) => {
  const dataset = await loadCalendarDataset(platform?.env, true);
  return { ...dataset, months: calendarMonths(dataset.events) };
};
