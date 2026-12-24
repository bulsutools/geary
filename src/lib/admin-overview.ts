import { parseEventDateSpans } from '#lib/calendar';
import type { CalendarEvent } from '#lib/calendar-types';
import { calculateFreshness, type FreshnessRecord, type Volatility } from '#lib/freshness';

export const reviewDomains = [
  { key: 'guides', label: 'Student guides', href: '/admin/articles' },
  { key: 'documents', label: 'Documents', href: '/admin/documents' },
  { key: 'collections', label: 'Directory collections', href: '/admin/directories' },
] as const;

export function summarizeFreshness(records: readonly (FreshnessRecord & { fallbackVolatility?: Volatility })[], now: Date) {
  let fresh = 0;
  let upcoming = 0;
  let reviewRequired = 0;
  let unverified = 0;
  let scored = 0;
  let scoreSum = 0;
  for (const record of records) {
    const result = calculateFreshness(record, { fallbackVolatility: record.fallbackVolatility, now });
    if (result.classification === 'unverified') unverified++;
    if (result.freshnessScore == null || result.staticExempt) continue;
    scored++;
    scoreSum += result.freshnessScore;
    if (result.classification === 'fresh') fresh++;
    else if (result.classification === 'upcoming') upcoming++;
    else reviewRequired++;
  }
  return { fresh, upcoming, reviewRequired, unverified, scoreSum, eligible: scored };
}

export function overviewDate(date: Date) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(date);
}

export function overviewDateLabel(value: string, withWeekday = false) {
  return new Intl.DateTimeFormat('en-PH', {
    timeZone: 'UTC', month: withWeekday ? 'long' : 'short', day: 'numeric', year: 'numeric',
    ...(withWeekday ? { weekday: 'long' } : {}),
  }).format(new Date(value + 'T00:00:00Z'));
}

function isCalendarDate(value: string) {
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function upcomingOverviewEvents(events: readonly CalendarEvent[], today: string) {
  return events
    .flatMap((event) => {
      if (event.lifecycle && event.lifecycle !== 'active') return [];
      const next = parseEventDateSpans(event).spans
        .filter(({ start, end }) => start <= end && end >= today && isCalendarDate(start) && isCalendarDate(end))
        .sort((a, b) => a.start.localeCompare(b.start))[0];
      if (!next) return [];
      return [{
        id: event.id,
        title: event.title,
        category: event.category,
        start: next.start,
        end: next.end,
        order: next.start < today ? today : next.start,
        dateLabel: next.start === next.end
          ? overviewDateLabel(next.start)
          : `${overviewDateLabel(next.start)} – ${overviewDateLabel(next.end)}`,
      }];
    })
    .sort((a, b) => a.order.localeCompare(b.order) || a.start.localeCompare(b.start) || a.title.localeCompare(b.title))
    .slice(0, 4);
}
