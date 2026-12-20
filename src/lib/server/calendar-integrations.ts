import { managedGuideLinks } from './public-relationships';
import { formatIsoDateReadable, parseEventDateSpans } from '#lib/calendar';
import type { CalendarApiResponse } from '#lib/calendar-types';
import { loadCalendarDataset } from '#lib/server/repositories/calendar';
import { matchesReview, procedures, reverseWindowIds } from './relationship-pilots';
import { existingGuideSlugs } from '#lib/server/resource-integrations';
import type { ResourceAction } from '#lib/resource-links';
import type { DbEnv } from '#lib/server/db';

export async function calendarGuideActions(env?: DbEnv) {
  const guides = await existingGuideSlugs(Object.values(procedures).flatMap((items) => items.map((item) => item.slug)), env);
  const actions: Record<string, ResourceAction[]> = {};
  for (const [id, items] of Object.entries(procedures)) {
    actions[id] = items.filter((item) => guides.has(item.slug)).map((item) => ({
      href: `/guides/${item.slug}#${item.heading}`, label: item.label, destination: 'guide',
    }));
  }
  return actions;
}

export function applicableCalendarActions(
  calendar: CalendarApiResponse,
  actions: Record<string, ResourceAction[]>,
): Record<string, ResourceAction[]> {
  return Object.fromEntries(calendar.events
    .filter((event) => actions[event.id]?.length && matchesReview(calendar.meta.academicYear, event))
    .map((event) => [event.id, actions[event.id]!]));
}

export interface GuideSchedule {
  heading: string;
  date: string;
  title: string;
  action: ResourceAction;
}

export function upcomingGuideSchedules(calendar: CalendarApiResponse, slug: string, today: string): GuideSchedule[] {
  return calendar.events.flatMap((event) => {
    if (!reverseWindowIds.has(event.id)) return [];
    const procedure = procedures[event.id]?.find((item) => item.slug === slug);
    if (!procedure || !matchesReview(calendar.meta.academicYear, event) || event.subjectToPresidentialChange) return [];
    const { spans, tba } = parseEventDateSpans(event);
    const remaining = spans.filter((span) => span.end >= today);
    if (tba || remaining.length === 0) return [];
    return [{
      heading: procedure.heading,
      date: remaining.map((span) => span.start === span.end ? formatIsoDateReadable(span.start)
        : `${formatIsoDateReadable(span.start)} – ${formatIsoDateReadable(span.end)}`).join(', '),
      title: event.title,
      action: {
        href: `/calendar?${new URLSearchParams({ month: event.month, event: event.id })}`,
        label: 'View schedule',
        destination: 'calendar' as const,
      },
    }];
  });
}

export async function loadGuideRelationships(slug: string, env?: DbEnv) {
  const today = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date());
  const managed = await managedGuideLinks(slug, today, env).catch(() => ({ actions: [], schedules: [] }));
  if (managed) return managed;
  const calendar = Object.values(procedures).some((items) => items.some((item) => item.slug === slug))
    ? await loadCalendarDataset(env).catch(() => undefined) : undefined;
  return { actions: [], schedules: calendar ? upcomingGuideSchedules(calendar, slug, today) : [] };
}
