import {
  CALENDAR_CATEGORY_MAP,
  type CalendarCategory,
  type CalendarEvent,
} from '#lib/calendar-types';

export interface CalendarMonthGroup {
  month: string;
  monthLabel: string;
  events: CalendarEvent[];
}

export interface CalendarMonthMeta {
  month: string;
  label: string;
  shortLabel: string;
}

export const CALENDAR_MONTHS: readonly CalendarMonthMeta[] = [
  { month: '2026-06', label: 'June 2026', shortLabel: "Jun '26" },
  { month: '2026-07', label: 'July 2026', shortLabel: "Jul '26" },
  { month: '2026-08', label: 'August 2026', shortLabel: "Aug '26" },
  { month: '2026-09', label: 'September 2026', shortLabel: "Sep '26" },
  { month: '2026-10', label: 'October 2026', shortLabel: "Oct '26" },
  { month: '2026-11', label: 'November 2026', shortLabel: "Nov '26" },
  { month: '2026-12', label: 'December 2026', shortLabel: "Dec '26" },
  { month: '2027-01', label: 'January 2027', shortLabel: "Jan '27" },
  { month: '2027-02', label: 'February 2027', shortLabel: "Feb '27" },
  { month: '2027-03', label: 'March 2027', shortLabel: "Mar '27" },
  { month: '2027-04', label: 'April 2027', shortLabel: "Apr '27" },
  { month: '2027-05', label: 'May 2027', shortLabel: "May '27" },
  { month: '2027-06', label: 'June 2027', shortLabel: "Jun '27" },
] as const;

export function calendarMonths(events: readonly CalendarEvent[]): readonly CalendarMonthMeta[] {
  const months = new Map(CALENDAR_MONTHS.map((month) => [month.month, month]));
  function add(month: string) {
    if (!isValidCalendarMonth(month) || months.has(month)) return;
    const date = new Date(month + '-01T00:00:00Z');
    months.set(month, {
      month,
      label: date.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }),
      shortLabel: date.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' }) + " '" + month.slice(2, 4),
    });
  }
  for (const event of events) {
    add(event.month);
    for (const span of parseEventDateSpans(event).spans) {
      const start = parseMonthKey(span.start.slice(0, 7));
      const end = parseMonthKey(span.end.slice(0, 7));
      for (let monthIndex = start.year * 12 + start.month - 1; monthIndex <= end.year * 12 + end.month - 1; monthIndex++) {
        add(Math.floor(monthIndex / 12) + '-' + pad2(monthIndex % 12 + 1));
      }
    }
  }
  return [...months.values()].sort((a, b) => a.month.localeCompare(b.month));
}

const MONTH_ABBR_TO_NUM: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatIsoDate(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

export function parseMonthKey(monthKey: string): { year: number; month: number } {
  const [y, m] = monthKey.split('-').map((v) => Number.parseInt(v, 10));
  return { year: y, month: m };
}

export function getTodayIso(today = new Date()): string {
  return formatIsoDate(today.getFullYear(), today.getMonth() + 1, today.getDate());
}

/**
 * Returns the initial month key (`YYYY-MM`) for `/calendar`:
 * today's month if within `2026-06`..`2027-06`, otherwise clamped to the nearest bound.
 */
export function getDefaultCalendarMonth(today = new Date(), months = CALENDAR_MONTHS): string {
  const current = `${today.getFullYear()}-${pad2(today.getMonth() + 1)}`;
  const first = months[0]!.month;
  const last = months[months.length - 1]!.month;
  if (current < first) return first;
  if (current > last) return last;
  return months.find(({ month }) => month >= current)?.month ?? last;
}

export function isValidCalendarMonth(month: string | null | undefined): month is string {
  return Boolean(month && /^\d{4}-(0[1-9]|1[0-2])$/.test(month));
}

export function getDefaultSelectedDate(month: string, today = new Date()): string {
  const todayIso = getTodayIso(today);
  if (todayIso.startsWith(`${month}-`)) return todayIso;
  return `${month}-01`;
}

export function formatIsoDateReadable(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map((v) => Number.parseInt(v, 10));
  const date = new Date(Date.UTC(y, m - 1, d));
  const month = date.toLocaleDateString('en-US', { month: 'long', timeZone: 'UTC' });
  const day = date.getUTCDate();
  const weekday = date.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
  const year = date.getUTCFullYear();
  return `${month} ${day}, ${weekday}, ${year}`;
}

const calendarDayFormatter = new Intl.DateTimeFormat('en-US', {
  weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC',
});

export function formatCalendarDay(isoDate: string): string {
  return calendarDayFormatter.format(new Date(isoDate + 'T00:00:00Z'));
}

export interface EventDateSpan {
  start: string;
  end: string;
}

/**
 * Expands `event.dateText` (e.g. `"29"`, `"1 to 3"`, `"29 to Jul 11"`, `"13, 16, 20"`,
 * `"17 to 21, 24"`, `"TBA"`) into exact `YYYY-MM-DD` spans.
 */
export function parseEventDateSpans(event: CalendarEvent): {
  spans: EventDateSpan[];
  tba: boolean;
} {
  const raw = event.dateText.trim();
  if (!raw || raw.toUpperCase() === 'TBA') {
    return { spans: [], tba: true };
  }

  const { year: startYear, month: startMonth } = parseMonthKey(event.month);
  const spans: EventDateSpan[] = [];

  for (const segment of raw.split(',')) {
    const part = segment.trim();
    if (!part) continue;

    const crossMonth = part.match(/^(\d{1,2})\s+to\s+([A-Za-z]{3})\s+(\d{1,2})$/i);
    if (crossMonth) {
      const startDay = Number.parseInt(crossMonth[1]!, 10);
      const endMonth = MONTH_ABBR_TO_NUM[crossMonth[2]!.toLowerCase()];
      const endDay = Number.parseInt(crossMonth[3]!, 10);
      if (endMonth) {
        const endYear = endMonth < startMonth ? startYear + 1 : startYear;
        spans.push({
          start: formatIsoDate(startYear, startMonth, startDay),
          end: formatIsoDate(endYear, endMonth, endDay),
        });
      }
      continue;
    }

    const sameMonthRange = part.match(/^(\d{1,2})\s+to\s+(\d{1,2})$/i);
    if (sameMonthRange) {
      const d1 = Number.parseInt(sameMonthRange[1]!, 10);
      const d2 = Number.parseInt(sameMonthRange[2]!, 10);
      spans.push({
        start: formatIsoDate(startYear, startMonth, Math.min(d1, d2)),
        end: formatIsoDate(startYear, startMonth, Math.max(d1, d2)),
      });
      continue;
    }

    const singleDay = part.match(/^(\d{1,2})$/);
    if (singleDay) {
      const d = Number.parseInt(singleDay[1]!, 10);
      const iso = formatIsoDate(startYear, startMonth, d);
      spans.push({ start: iso, end: iso });
    }
  }

  return { spans, tba: spans.length === 0 };
}

/**
 * Filters calendar events by multi-token literal substring query (matching title,
 * month, date text, or category label) and optional selected categories.
 */
export function filterCalendarEvents(
  events: readonly CalendarEvent[],
  rawQuery: string,
  selectedCategories: ReadonlySet<CalendarCategory> | readonly CalendarCategory[] = [],
): CalendarEvent[] {
  const categorySet =
    selectedCategories instanceof Set ? selectedCategories : new Set(selectedCategories);
  const terms = rawQuery
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  return events.filter((event) => {
    if (categorySet.size > 0 && !categorySet.has(event.category)) {
      return false;
    }

    if (terms.length === 0) {
      return true;
    }

    const haystack = [
      event.title,
      event.monthLabel,
      event.dateText,
      CALENDAR_CATEGORY_MAP[event.category].label,
    ]
      .join(' ')
      .toLowerCase();

    return terms.every((term) => haystack.includes(term));
  });
}

/** Groups calendar events chronologically by `YYYY-MM` while preserving intra-month order. */
export function groupCalendarEventsByMonth(
  events: readonly CalendarEvent[],
): CalendarMonthGroup[] {
  const map = new Map<string, CalendarMonthGroup>();

  for (const event of events) {
    const existing = map.get(event.month);
    if (existing) {
      existing.events.push(event);
    } else {
      map.set(event.month, {
        month: event.month,
        monthLabel: event.monthLabel,
        events: [event],
      });
    }
  }

  return Array.from(map.values()).sort((a, b) => a.month.localeCompare(b.month));
}

function monthBounds(monthKey: string): { start: string; end: string } {
  const { year, month } = parseMonthKey(monthKey);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return {
    start: formatIsoDate(year, month, 1),
    end: formatIsoDate(year, month, daysInMonth),
  };
}

export interface CalendarScheduleEntry {
  event: CalendarEvent;
  spans: EventDateSpan[];
}

export interface CalendarScheduleGroup {
  date: string;
  entries: CalendarScheduleEntry[];
}

/** List each event once per month, using its earliest day within that month. */
export function buildMonthSchedule(month: string, events: readonly CalendarEvent[]): CalendarScheduleGroup[] {
  const { start, end } = monthBounds(month);
  const groups = new Map<string, CalendarScheduleEntry[]>();
  for (const event of events) {
    const { spans, tba } = parseEventDateSpans(event);
    const visibleSpans = spans.filter((span) => span.start <= end && span.end >= start)
      .sort((a, b) => a.start.localeCompare(b.start));
    if (!visibleSpans.length && (!tba || event.month !== month)) continue;
    const date = visibleSpans[0] ? (visibleSpans[0].start < start ? start : visibleSpans[0].start) : '';
    const entries = groups.get(date) ?? [];
    entries.push({ event, spans: visibleSpans });
    groups.set(date, entries);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => (a || '9999-99').localeCompare(b || '9999-99'))
    .map(([date, entries]) => ({
      date,
      entries: entries.sort((a, b) => a.event.title.localeCompare(b.event.title) || a.event.id.localeCompare(b.event.id)),
    }));
}

/** Counts matching events active in each of the 13 academic calendar months (including cross-month spans). */
export function countMatchingEventsByMonth(
  events: readonly CalendarEvent[],
  months = calendarMonths(events),
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const m of months) counts[m.month] = 0;

  for (const event of events) {
    const { spans, tba } = parseEventDateSpans(event);
    if (tba) {
      if (event.month in counts) counts[event.month]! += 1;
      continue;
    }
    for (const m of months) {
      const { start, end } = monthBounds(m.month);
      if (spans.some((span) => span.start <= end && span.end >= start)) {
        counts[m.month]! += 1;
      }
    }
  }
  return counts;
}

export interface GridDayCell {
  date: string;
  day: number;
  inMonth: boolean;
  overflowCount: number;
}

export interface GridWeekSegment {
  event: CalendarEvent;
  startCol: number;
  endCol: number;
  lane: number;
  continuesBefore: boolean;
  continuesAfter: boolean;
  anchorDate: string;
}

export interface GridWeekRow {
  days: GridDayCell[];
  visibleSegments: GridWeekSegment[];
}

export interface MonthGridModel {
  month: string;
  weeks: GridWeekRow[];
  eventsByDate: Record<string, CalendarEvent[]>;
  tbaEvents: CalendarEvent[];
}

export const DESKTOP_MAX_EVENT_LANES = 2;
export const CALENDAR_WORKSPACE_WEEKS = 6;

function addDaysIso(isoDate: string, offset: number): string {
  const [y, m, d] = isoDate.split('-').map((v) => Number.parseInt(v, 10));
  const dt = new Date(Date.UTC(y, m - 1, d + offset));
  return formatIsoDate(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function buildMonthGrid(
  monthKey: string,
  events: readonly CalendarEvent[],
  maxEventLanes = DESKTOP_MAX_EVENT_LANES,
  minimumWeeks = 0,
): MonthGridModel {
  const { year, month } = parseMonthKey(monthKey);
  const firstOfMonth = new Date(Date.UTC(year, month - 1, 1));
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const leadingPad = firstOfMonth.getUTCDay(); // 0 = Sun .. 6 = Sat
  const totalCells = Math.max(minimumWeeks, Math.ceil((leadingPad + daysInMonth) / 7)) * 7;
  const gridStartIso = addDaysIso(formatIsoDate(year, month, 1), -leadingPad);
  const gridEndIso = addDaysIso(gridStartIso, totalCells - 1);

  const parsedEvents = events.map((event) => ({
    event,
    ...parseEventDateSpans(event),
  }));

  const tbaEvents = parsedEvents
    .filter((entry) => entry.tba && entry.event.month === monthKey)
    .map((entry) => entry.event);

  const eventsByDate: Record<string, CalendarEvent[]> = {};
  for (let i = 0; i < totalCells; i += 1) {
    eventsByDate[addDaysIso(gridStartIso, i)] = [];
  }

  for (const { event, spans } of parsedEvents) {
    for (const span of spans) {
      if (span.end < gridStartIso || span.start > gridEndIso) continue;
      let cursor = span.start < gridStartIso ? gridStartIso : span.start;
      const limit = span.end > gridEndIso ? gridEndIso : span.end;
      while (cursor <= limit) {
        const bucket = eventsByDate[cursor];
        if (bucket && !bucket.some((existing) => existing.id === event.id)) {
          bucket.push(event);
        }
        cursor = addDaysIso(cursor, 1);
      }
    }
  }

  const weeks: GridWeekRow[] = [];
  const weekCount = totalCells / 7;

  for (let w = 0; w < weekCount; w += 1) {
    const weekStartIso = addDaysIso(gridStartIso, w * 7);
    const weekEndIso = addDaysIso(weekStartIso, 6);
    const days: GridDayCell[] = Array.from({ length: 7 }, (_, col) => {
      const date = addDaysIso(weekStartIso, col);
      const day = Number.parseInt(date.slice(8, 10), 10);
      return {
        date,
        day,
        inMonth: date.startsWith(`${monthKey}-`),
        overflowCount: 0,
      };
    });

    const rawSegments: Array<Omit<GridWeekSegment, 'lane'>> = [];
    for (const { event, spans } of parsedEvents) {
      for (const span of spans) {
        if (span.end < weekStartIso || span.start > weekEndIso) continue;
        const clampedStart = span.start < weekStartIso ? weekStartIso : span.start;
        const clampedEnd = span.end > weekEndIso ? weekEndIso : span.end;
        const startCol = days.findIndex((d) => d.date === clampedStart);
        const endCol = days.findIndex((d) => d.date === clampedEnd);
        if (startCol < 0 || endCol < 0) continue;
        rawSegments.push({
          event,
          startCol,
          endCol,
          continuesBefore: span.start < weekStartIso,
          continuesAfter: span.end > weekEndIso,
          anchorDate: clampedStart,
        });
      }
    }

    rawSegments.sort((a, b) => {
      const multiDay = (segment: typeof a) => segment.startCol !== segment.endCol
        || segment.continuesBefore || segment.continuesAfter;
      return Number(multiDay(b)) - Number(multiDay(a))
        || a.startCol - b.startCol
        || (b.endCol - b.startCol) - (a.endCol - a.startCol)
        || a.event.title.localeCompare(b.event.title)
        || a.event.id.localeCompare(b.event.id);
    });

    // Occupied day columns in each lane. A single-day event can fit before
    // a later multi-day bar that already claimed the same lane.
    const laneDays: number[] = [];
    const placedSegments: GridWeekSegment[] = [];

    for (const seg of rawSegments) {
      const daysMask = ((1 << (seg.endCol - seg.startCol + 1)) - 1) << seg.startCol;
      let lane = laneDays.findIndex((occupied) => (occupied & daysMask) === 0);
      if (lane === -1) {
        lane = laneDays.length;
        laneDays.push(daysMask);
      } else {
        laneDays[lane]! |= daysMask;
      }
      placedSegments.push({ ...seg, lane });
    }

    const visibleSegments = placedSegments.filter((s) => s.lane < maxEventLanes);
    for (const seg of placedSegments) {
      if (seg.lane >= maxEventLanes) {
        for (let col = seg.startCol; col <= seg.endCol; col += 1) {
          days[col]!.overflowCount += 1;
        }
      }
    }

    weeks.push({ days, visibleSegments });
  }

  return { month: monthKey, weeks, eventsByDate, tbaEvents };
}
