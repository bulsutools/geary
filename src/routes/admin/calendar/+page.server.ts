import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { CALENDAR_MONTHS, calendarMonths } from '#lib/calendar';
import {
  deleteCalendarEvent,
  updateCalendarMeta,
  upsertCalendarEvent,
} from '#lib/server/repositories/admin';
import { loadCalendarDataset } from '#lib/server/repositories/calendar';

export const load: PageServerLoad = async ({ platform }) => {
  const dataset = await loadCalendarDataset(platform?.env, true);
  return {
    meta: dataset.meta,
    categories: dataset.categories,
    events: dataset.events,
    months: calendarMonths(dataset.events),
  };
};

export const actions: Actions = {
  saveMeta: async ({ request, locals, platform }) => {
    const form = await request.formData();
    try {
      await updateCalendarMeta(
        {
          academicYear: String(form.get('academicYear') ?? ''),
          sourceLabel: String(form.get('sourceLabel') ?? ''),
          sourceUrl: String(form.get('sourceUrl') ?? ''),
          presidentialNote: String(form.get('presidentialNote') ?? ''),
        },
        locals.adminUser!.githubLogin,
        platform?.env,
      );
      return { savedMeta: true };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Failed to update metadata' });
    }
  },
  saveEvent: async ({ request, locals, platform }) => {
    const form = await request.formData();
    const month = String(form.get('month') ?? '').trim();
    const fallbackLabel = /^\d{4}-\d{2}$/.test(month)
      ? new Intl.DateTimeFormat('en-US', {
          month: 'long',
          year: 'numeric',
          timeZone: 'UTC',
        }).format(new Date(`${month}-01T00:00:00Z`))
      : '';
    const monthLabel =
      CALENDAR_MONTHS.find((m) => m.month === month)?.label ??
      (String(form.get('monthLabel') ?? '').trim() || fallbackLabel);

    try {
      await upsertCalendarEvent(
        {
          id: String(form.get('id') ?? '').trim() || `evt-${crypto.randomUUID()}`,
          month,
          monthLabel,
          dateText: String(form.get('dateText') ?? ''),
          title: String(form.get('title') ?? ''),
          category: String(form.get('category') ?? ''),
          lifecycle: (form.get('lifecycle') ?? undefined) as 'active' | 'cancelled' | 'archived' | undefined,
          subjectToPresidentialChange: form.get('subjectToPresidentialChange') === 'on',
        },
        locals.adminUser!.githubLogin,
        platform?.env,
      );
      return { savedEvent: true };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Failed to save event' });
    }
  },
  deleteEvent: async ({ request, locals, platform }) => {
    const form = await request.formData();
    const id = String(form.get('id') ?? '').trim();
    try {
      await deleteCalendarEvent(id, locals.adminUser!.githubLogin, platform?.env);
      return { deletedEvent: id };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Failed to delete event' });
    }
  },
};
