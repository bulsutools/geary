import { eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { CALENDAR_CATEGORY_MAP, type CalendarCategory } from '#lib/calendar-types';
import { invalidatePublicCaches } from '#lib/server/cache-purge';
import { getDb } from '#lib/server/db';
import { calendarEvents, calendarMeta } from '#lib/server/db/schema';
import { clearAcreState, indexResource } from '#lib/server/directories/acre';
import { recordAudit, type AdminRuntimeEnv } from './shared';

const calendarMetaSchema = z.object({
  academicYear: z.string().trim().min(1),
  sourceLabel: z.string().trim().optional(),
  sourceUrl: z.literal('').or(z.url({ protocol: /^https?$/ })).optional(),
  presidentialNote: z.string().trim().min(1),
});


export async function updateCalendarMeta(
  input: z.input<typeof calendarMetaSchema>,
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
) {
  const data = calendarMetaSchema.parse(input);
  const db = await getDb(runtimeEnv);

  await db.transaction(async (tx) => {
    const [previous] = await tx.select().from(calendarMeta).limit(1);
    if (previous && previous.academicYear !== data.academicYear) {
      await tx.update(calendarEvents).set({ academicCycle: previous.academicYear })
        .where(sql`${calendarEvents.academicCycle} is null`);
    }
    // Omitted source fields keep the stored values; admin forms always send them.
    const values = {
      ...data,
      sourceLabel: data.sourceLabel ?? previous?.sourceLabel ?? '',
      sourceUrl: data.sourceUrl ?? previous?.sourceUrl ?? '',
    };
    await tx.insert(calendarMeta).values({ id: previous?.id ?? 'ay-2026-2027', ...values })
      .onConflictDoUpdate({ target: calendarMeta.id, set: values });
  });

  await recordAudit(db, {
    actorLogin,
    action: 'update',
    entityType: 'calendar_meta',
    entityId: 'ay-2026-2027',
    summary: `Updated academic calendar metadata (${data.academicYear})`,
  });
  await invalidatePublicCaches(runtimeEnv);
}

const calendarEventSchema = z.object({
  id: z.string().trim().min(1),
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Month must be YYYY-MM'),
  monthLabel: z.string().trim().min(1),
  dateText: z.string().trim().min(1),
  title: z.string().trim().min(1),
  category: z.string().refine((v): v is CalendarCategory => v in CALENDAR_CATEGORY_MAP, 'Invalid category'),
  subjectToPresidentialChange: z.boolean().default(false),
  lifecycle: z.enum(['active', 'cancelled', 'archived']).optional(),
});

export async function upsertCalendarEvent(
  input: z.input<typeof calendarEventSchema>,
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
) {
  const data = calendarEventSchema.parse(input);
  const db = await getDb(runtimeEnv);
  const existing = await db.transaction(async (tx) => {
    const [previous] = await tx.select().from(calendarEvents).where(eq(calendarEvents.id, data.id)).limit(1);
    const [meta] = await tx.select().from(calendarMeta).limit(1);
    const [maxRow] = await tx.select({ maxSort: sql<number>`coalesce(max(${calendarEvents.sortOrder}), -1)` }).from(calendarEvents);
    const values = {
      ...data,
      lifecycle: data.lifecycle ?? previous?.lifecycle ?? 'active',
      academicCycle: previous?.academicCycle ?? meta?.academicYear,
      sortOrder: previous?.sortOrder ?? (maxRow?.maxSort ?? -1) + 1,
    };
    await tx.insert(calendarEvents).values(values).onConflictDoUpdate({ target: calendarEvents.id, set: values });
    await indexResource(tx, 'event:' + data.id);
    return previous;
  });

  await recordAudit(db, {
    actorLogin,
    action: existing ? 'update' : 'create',
    entityType: 'calendar_event',
    entityId: data.id,
    summary: `${existing ? 'Updated' : 'Created'} event "${data.title}" (${data.monthLabel} ${data.dateText})`,
  });
  await invalidatePublicCaches(runtimeEnv);
}

export async function deleteCalendarEvent(id: string, actorLogin: string, runtimeEnv?: AdminRuntimeEnv) {
  const db = await getDb(runtimeEnv);
  const [existing] = await db.select().from(calendarEvents).where(eq(calendarEvents.id, id)).limit(1);
  if (!existing) throw new Error('Calendar event not found.');

  await db.delete(calendarEvents).where(eq(calendarEvents.id, id));
  await clearAcreState(db, 'event:' + id);
  await recordAudit(db, {
    actorLogin,
    action: 'delete',
    entityType: 'calendar_event',
    entityId: id,
    summary: `Deleted event "${existing.title}"`,
  });
  await invalidatePublicCaches(runtimeEnv);
}
