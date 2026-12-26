import { eq } from 'drizzle-orm';
import {
  DEFAULT_REVIEW_INTERVAL_DAYS,
  evaluateFreshness,
  todayManilaIso,
  type ReviewDomain,
} from '#lib/freshness';
import { getDb, type DbEnv, type GearyDb } from '#lib/server/db';
import {
  adminAuditLogs,
  articles,
  documents,
  reviewState,
} from '#lib/server/db/schema';

export type ReviewStateRecord = typeof reviewState.$inferSelect;

export async function loadReviewStateForEntity(
  entityId: string,
  env?: DbEnv,
  existingDb?: GearyDb,
): Promise<ReviewStateRecord | null> {
  const db = existingDb ?? (await getDb(env));
  const [row] = await db
    .select()
    .from(reviewState)
    .where(eq(reviewState.entityId, entityId))
    .limit(1);
  return row ?? null;
}

export async function markEntityVerified(input: {
  entityId: string;
  actor: string;
  domain: ReviewDomain;
  summary?: string;
  note?: string;
  intervalDays?: number;
  env?: DbEnv;
  existingDb?: GearyDb;
}): Promise<ReviewStateRecord> {
  const db = input.existingDb ?? (await getDb(input.env));
  const verifiedAt = todayManilaIso();
  const intervalDays = Math.max(
    1,
    Math.round(input.intervalDays ?? DEFAULT_REVIEW_INTERVAL_DAYS[input.domain]),
  );
  const note = (input.note ?? '').trim().slice(0, 300);
  const updatedAt = new Date().toISOString();

  await db
    .insert(reviewState)
    .values({
      entityId: input.entityId,
      verifiedAt,
      reviewIntervalDays: intervalDays,
      reviewNote: note,
      updatedBy: input.actor,
      updatedAt,
    })
    .onConflictDoUpdate({
      target: reviewState.entityId,
      set: {
        verifiedAt,
        reviewIntervalDays: intervalDays,
        reviewNote: note,
        updatedBy: input.actor,
        updatedAt,
      },
    });

  await db.insert(adminAuditLogs).values({
    actorLogin: input.actor,
    action: 'verify',
    entityType: input.domain,
    entityId: input.entityId,
    summary: input.summary ?? `Marked ${input.entityId} still accurate (${verifiedAt})`,
    createdAt: updatedAt,
  });

  return {
    entityId: input.entityId,
    verifiedAt,
    reviewIntervalDays: intervalDays,
    reviewNote: note,
    updatedBy: input.actor,
    updatedAt,
  };
}

export async function loadNeedsReviewCount(
  env?: DbEnv,
  existingDb?: GearyDb,
): Promise<number> {
  const db = existingDb ?? (await getDb(env));
  const [articleRows, documentRows, reviewRows] = await Promise.all([
    db.select({ slug: articles.slug, updatedDate: articles.updatedDate }).from(articles),
    db.select({ slug: documents.slug, updatedDate: documents.updatedDate }).from(documents),
    db.select().from(reviewState),
  ]);
  const byEntity = new Map(reviewRows.map((row) => [row.entityId, row]));
  const today = todayManilaIso();
  let count = 0;

  for (const row of articleRows) {
    const state = byEntity.get(`guide:${row.slug}`);
    if (
      evaluateFreshness({
        verifiedAt: state?.verifiedAt,
        updatedDate: row.updatedDate,
        intervalDays: state?.reviewIntervalDays,
        domain: 'guide',
        today,
      }).needsReview
    ) {
      count += 1;
    }
  }
  for (const row of documentRows) {
    const state = byEntity.get(`document:${row.slug}`);
    if (
      evaluateFreshness({
        verifiedAt: state?.verifiedAt,
        updatedDate: row.updatedDate,
        intervalDays: state?.reviewIntervalDays,
        domain: 'document',
        today,
      }).needsReview
    ) {
      count += 1;
    }
  }
  return count;
}
