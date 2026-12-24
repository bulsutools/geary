import { asc } from 'drizzle-orm';
import {
  ACADEMIC_CALENDAR_META,
  CALENDAR_CATEGORIES,
  type CalendarApiResponse,
  type CalendarCategory,
  type CalendarEvent,
} from '#lib/calendar-types';
import { getDb, type DbEnv, type GearyDb } from '#lib/server/db';
import { calendarEvents, calendarMeta } from '#lib/server/db/schema';

export async function loadCalendarDataset(
  runtimeEnv?: DbEnv,
  includeInactive = false,
  existingDb?: GearyDb,
): Promise<CalendarApiResponse> {
  const db = existingDb ?? (await getDb(runtimeEnv));

  const [metaRow] = await db.select().from(calendarMeta).limit(1);
  const eventRows = await db
    .select()
    .from(calendarEvents)
    .orderBy(asc(calendarEvents.sortOrder));

  const meta = metaRow
    ? {
        academicYear: metaRow.academicYear,
        sourceLabel: metaRow.sourceLabel,
        sourceUrl: metaRow.sourceUrl,
        presidentialNote: metaRow.presidentialNote,
      }
    : ACADEMIC_CALENDAR_META;

  const events: CalendarEvent[] = eventRows.filter((row) => includeInactive || row.lifecycle === 'active').map((row) => ({
    id: row.id,
    ...(includeInactive ? {
      lifecycle: row.lifecycle as CalendarEvent['lifecycle'],
      academicCycle: row.academicCycle ?? meta.academicYear,
    } : {}),
    month: row.month,
    monthLabel: row.monthLabel,
    dateText: row.dateText,
    title: row.title,
    category: row.category as CalendarCategory,
    ...(row.subjectToPresidentialChange ? { subjectToPresidentialChange: true } : {}),
    ...(row.lastVerifiedAt ? { lastVerifiedAt: row.lastVerifiedAt } : {}),
    ...(row.verifiedBy ? { verifiedBy: row.verifiedBy } : {}),
    verificationStatus: row.verificationStatus,
    validUntil: row.validUntil,
    volatility: row.volatility,
    reviewIntervalDays: row.reviewIntervalDays,
  }));

  return {
    meta: meta as typeof ACADEMIC_CALENDAR_META,
    categories: CALENDAR_CATEGORIES,
    events,
  };
}
