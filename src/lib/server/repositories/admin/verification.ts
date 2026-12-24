import { and, desc, eq } from 'drizzle-orm';
import {
  calculateFreshness,
  defaultVolatilityForGuide,
  defaultVolatilityForResource,
  normalizeVerificationStatus,
  normalizeVolatility,
  REVIEW_FLAG_TRIGGERS,
  type FreshnessResourceType,
  type FreshnessResult,
  type ReviewFlagTrigger,
  type Volatility,
} from '#lib/freshness';
import { invalidatePublicCaches } from '#lib/server/cache-purge';
import { getDb } from '#lib/server/db';
import {
  articles,
  calendarEvents,
  categorySettings,
  directoryCollections,
  directoryRelationships,
  documents,
  mapLocations,
  reviewFlags,
  verificationHistory,
} from '#lib/server/db/schema';
import { recordAudit, type AdminRuntimeEnv } from './shared';

export const FRESHNESS_RESOURCE_TYPES = ['guide', 'document', 'directory', 'calendar_event', 'map_location'] as const;

export interface VerificationRecord {
  lastVerifiedAt: string | null;
  verifiedBy: string | null;
  reviewIntervalDays: number | null;
  volatility: string | null;
  verificationSource: string | null;
  verificationStatus: string;
  validUntil: string | null;
}

const ENTITY_PREFIX: Record<string, FreshnessResourceType> = {
  guide: 'guide',
  document: 'document',
  event: 'calendar_event',
  location: 'map_location',
  record: 'directory',
};

export function resourceFromEntityId(entityId: string | null | undefined): { type: FreshnessResourceType; id: string } | null {
  if (!entityId) return null;
  const split = entityId.indexOf(':');
  if (split < 1) return null;
  const prefix = entityId.slice(0, split);
  const rest = entityId.slice(split + 1);
  const type = ENTITY_PREFIX[prefix];
  if (!type || !rest) return null;
  if (type === 'directory') {
    const collection = rest.split(':')[0];
    return collection ? { type, id: collection } : null;
  }
  return { type, id: rest };
}

export function entityIdForResource(type: FreshnessResourceType, id: string): string | null {
  if (type === 'guide') return 'guide:' + id;
  if (type === 'document') return 'document:' + id;
  if (type === 'calendar_event') return 'event:' + id;
  if (type === 'map_location') return 'location:' + id;
  return null;
}

function isResourceType(value: string): value is FreshnessResourceType {
  return (FRESHNESS_RESOURCE_TYPES as readonly string[]).includes(value);
}

async function loadRow(type: FreshnessResourceType, id: string, runtimeEnv?: AdminRuntimeEnv) {
  const db = await getDb(runtimeEnv);
  if (type === 'guide') {
    const [row] = await db.select().from(articles).where(eq(articles.slug, id)).limit(1);
    return row ? { db, row, title: row.title } : null;
  }
  if (type === 'document') {
    const [row] = await db.select().from(documents).where(eq(documents.slug, id)).limit(1);
    return row ? { db, row, title: row.name } : null;
  }
  if (type === 'directory') {
    const [row] = await db.select().from(directoryCollections).where(eq(directoryCollections.slug, id)).limit(1);
    return row ? { db, row, title: row.title } : null;
  }
  if (type === 'calendar_event') {
    const [row] = await db.select().from(calendarEvents).where(eq(calendarEvents.id, id)).limit(1);
    return row ? { db, row, title: row.title } : null;
  }
  const [row] = await db.select().from(mapLocations).where(eq(mapLocations.id, id)).limit(1);
  return row ? { db, row, title: row.name } : null;
}

export async function fallbackVolatility(type: FreshnessResourceType, row: VerificationRecord & { category?: string | null; freshnessMode?: string | null; body?: string | null }, runtimeEnv?: AdminRuntimeEnv): Promise<Volatility> {
  if (type !== 'guide') return defaultVolatilityForResource(type);
  const db = await getDb(runtimeEnv);
  const category = row.category ?? '';
  const [setting] = category
    ? await db.select({ mode: categorySettings.defaultFreshnessMode }).from(categorySettings).where(eq(categorySettings.slug, category)).limit(1)
    : [];
  return defaultVolatilityForGuide({
    freshnessMode: row.freshnessMode,
    category,
    categoryDefaultFreshnessMode: setting?.mode,
    body: row.body,
  });
}

export async function freshnessForRow(
  type: FreshnessResourceType,
  row: VerificationRecord & { category?: string | null; freshnessMode?: string | null; body?: string | null },
  runtimeEnv?: AdminRuntimeEnv,
  now = new Date(),
): Promise<FreshnessResult> {
  return calculateFreshness(row, { fallbackVolatility: await fallbackVolatility(type, row, runtimeEnv), now });
}

async function writeVerification(
  type: FreshnessResourceType,
  id: string,
  patch: Partial<VerificationRecord>,
  runtimeEnv?: AdminRuntimeEnv,
) {
  const db = await getDb(runtimeEnv);
  if (type === 'guide') await db.update(articles).set(patch).where(eq(articles.slug, id));
  else if (type === 'document') await db.update(documents).set(patch).where(eq(documents.slug, id));
  else if (type === 'directory') await db.update(directoryCollections).set(patch).where(eq(directoryCollections.slug, id));
  else if (type === 'calendar_event') await db.update(calendarEvents).set(patch).where(eq(calendarEvents.id, id));
  else await db.update(mapLocations).set(patch).where(eq(mapLocations.id, id));
}

function auditType(type: FreshnessResourceType) {
  if (type === 'guide') return 'article' as const;
  if (type === 'document') return 'document' as const;
  if (type === 'directory') return 'directory_collection' as const;
  if (type === 'calendar_event') return 'calendar_event' as const;
  return 'map_location' as const;
}

export async function verifyResource(
  type: FreshnessResourceType,
  id: string,
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
  input: { verifiedBy?: string | null; verificationSource?: string | null; note?: string | null } = {},
) {
  const loaded = await loadRow(type, id, runtimeEnv);
  if (!loaded) throw new Error('Resource not found.');
  const verifiedAt = new Date().toISOString();
  const verifiedBy = input.verifiedBy === undefined ? loaded.row.verifiedBy : input.verifiedBy;
  await writeVerification(type, id, {
    lastVerifiedAt: verifiedAt,
    verifiedBy: verifiedBy ?? null,
    verificationStatus: 'verified',
    verificationSource: input.verificationSource?.trim() || loaded.row.verificationSource,
  }, runtimeEnv);
  await loaded.db.insert(verificationHistory).values({
    id: crypto.randomUUID(),
    resourceType: type,
    resourceId: id,
    verifiedAt,
    verifiedBy: verifiedBy ?? null,
    verificationSource: input.verificationSource?.trim() || loaded.row.verificationSource,
    note: input.note?.trim() || null,
    actorLogin,
  });
  await recordAudit(loaded.db, {
    actorLogin,
    action: 'update',
    entityType: auditType(type),
    entityId: id,
    summary: `Verified ${type.replace('_', ' ')} "${loaded.title}"`,
  });
  await invalidatePublicCaches(runtimeEnv);
  return verifiedAt;
}

export async function clearResourceVerification(
  type: FreshnessResourceType,
  id: string,
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
) {
  const loaded = await loadRow(type, id, runtimeEnv);
  if (!loaded) throw new Error('Resource not found.');
  await writeVerification(type, id, {
    verifiedBy: null,
    lastVerifiedAt: null,
    verificationStatus: loaded.row.verificationStatus === 'verified' ? 'unverified' : loaded.row.verificationStatus,
  }, runtimeEnv);
  await recordAudit(loaded.db, {
    actorLogin,
    action: 'update',
    entityType: auditType(type),
    entityId: id,
    summary: `Removed verification from ${type.replace('_', ' ')} "${loaded.title}"`,
  });
  await invalidatePublicCaches(runtimeEnv);
}

export async function configureResourceReview(
  type: FreshnessResourceType,
  id: string,
  actorLogin: string,
  input: {
    volatility?: string | null;
    reviewIntervalDays?: number | null;
    validUntil?: string | null;
    verificationSource?: string | null;
    verificationStatus?: string | null;
  },
  runtimeEnv?: AdminRuntimeEnv,
) {
  const loaded = await loadRow(type, id, runtimeEnv);
  if (!loaded) throw new Error('Resource not found.');
  const volatility = input.volatility === undefined ? loaded.row.volatility : normalizeVolatility(input.volatility);
  if (input.volatility && !volatility) throw new Error('Choose a valid review volatility.');
  const interval = input.reviewIntervalDays === undefined
    ? loaded.row.reviewIntervalDays
    : input.reviewIntervalDays == null || input.reviewIntervalDays === 0
      ? null
      : Math.round(input.reviewIntervalDays);
  if (interval != null && (interval < 1 || interval > 3650)) throw new Error('Review interval must be between 1 and 3650 days.');
  const status = input.verificationStatus == null ? loaded.row.verificationStatus : normalizeVerificationStatus(input.verificationStatus);
  const validUntil = input.validUntil === undefined ? loaded.row.validUntil : input.validUntil?.trim() || null;
  if (validUntil && Number.isNaN(new Date(validUntil).getTime())) throw new Error('Enter a valid validity date.');
  await writeVerification(type, id, {
    volatility,
    reviewIntervalDays: interval,
    validUntil,
    verificationSource: input.verificationSource === undefined ? loaded.row.verificationSource : input.verificationSource?.trim() || null,
    verificationStatus: status,
  }, runtimeEnv);
  if (status === 'outdated' || status === 'superseded' || status === 'expired') {
    await flagDependents(type, id, actorLogin, runtimeEnv);
  }
  if (validUntil && new Date(validUntil).getTime() < Date.now()) {
    await openReviewFlag(type, id, 'expiration', 'Validity date has passed.', actorLogin, runtimeEnv);
  }
  await recordAudit(loaded.db, {
    actorLogin,
    action: 'update',
    entityType: auditType(type),
    entityId: id,
    summary: `Updated review settings for ${type.replace('_', ' ')} "${loaded.title}"`,
  });
  await invalidatePublicCaches(runtimeEnv);
}

export async function openReviewFlag(
  type: FreshnessResourceType,
  id: string,
  trigger: string,
  note: string | null,
  actorLogin: string | null,
  runtimeEnv?: AdminRuntimeEnv,
) {
  if (!isResourceType(type)) throw new Error('Unknown resource type.');
  if (!(REVIEW_FLAG_TRIGGERS as readonly string[]).includes(trigger)) throw new Error('Unknown review trigger.');
  const loaded = await loadRow(type, id, runtimeEnv);
  if (!loaded) throw new Error('Resource not found.');
  const existing = await loaded.db.select({ id: reviewFlags.id }).from(reviewFlags).where(and(
    eq(reviewFlags.resourceType, type),
    eq(reviewFlags.resourceId, id),
    eq(reviewFlags.trigger, trigger),
    eq(reviewFlags.status, 'open'),
  )).limit(1);
  if (existing.length) return existing[0]!.id;
  const flagId = crypto.randomUUID();
  await loaded.db.insert(reviewFlags).values({
    id: flagId,
    resourceType: type,
    resourceId: id,
    trigger: trigger as ReviewFlagTrigger,
    note: note?.trim() || null,
    status: 'open',
    createdAt: new Date().toISOString(),
    createdBy: actorLogin,
  });
  return flagId;
}

export async function resolveReviewFlag(flagId: string, actorLogin: string, runtimeEnv?: AdminRuntimeEnv) {
  const db = await getDb(runtimeEnv);
  const [flag] = await db.select().from(reviewFlags).where(eq(reviewFlags.id, flagId)).limit(1);
  if (!flag) throw new Error('Review flag not found.');
  if (flag.status === 'resolved') return;
  await db.update(reviewFlags).set({
    status: 'resolved',
    resolvedAt: new Date().toISOString(),
    resolvedBy: actorLogin,
  }).where(eq(reviewFlags.id, flagId));
  await recordAudit(db, {
    actorLogin,
    action: 'update',
    entityType: auditType(flag.resourceType as FreshnessResourceType),
    entityId: flag.resourceId,
    summary: `Resolved review flag on ${flag.resourceType} "${flag.resourceId}"`,
  });
}

export async function listVerificationHistory(type: FreshnessResourceType, id: string, runtimeEnv?: AdminRuntimeEnv) {
  const db = await getDb(runtimeEnv);
  return db.select().from(verificationHistory)
    .where(and(eq(verificationHistory.resourceType, type), eq(verificationHistory.resourceId, id)))
    .orderBy(desc(verificationHistory.verifiedAt));
}

export async function listOpenFlags(type: FreshnessResourceType, id: string, runtimeEnv?: AdminRuntimeEnv) {
  const db = await getDb(runtimeEnv);
  return db.select().from(reviewFlags).where(and(
    eq(reviewFlags.resourceType, type),
    eq(reviewFlags.resourceId, id),
    eq(reviewFlags.status, 'open'),
  )).orderBy(desc(reviewFlags.createdAt));
}

export async function loadResourceReview(type: FreshnessResourceType, id: string, runtimeEnv?: AdminRuntimeEnv) {
  const loaded = await loadRow(type, id, runtimeEnv);
  if (!loaded) return null;
  const freshness = await freshnessForRow(type, loaded.row, runtimeEnv);
  const [history, flags] = await Promise.all([
    listVerificationHistory(type, id, runtimeEnv),
    listOpenFlags(type, id, runtimeEnv),
  ]);
  return {
    type,
    id,
    title: loaded.title,
    verifiedBy: loaded.row.verifiedBy,
    verificationSource: loaded.row.verificationSource,
    validUntil: loaded.row.validUntil,
    volatility: normalizeVolatility(loaded.row.volatility) ?? freshness.volatility,
    reviewIntervalDays: loaded.row.reviewIntervalDays,
    verificationStatus: normalizeVerificationStatus(loaded.row.verificationStatus),
    freshness,
    history,
    flags,
  };
}

async function flagDependents(type: FreshnessResourceType, id: string, actorLogin: string, runtimeEnv?: AdminRuntimeEnv) {
  const entityId = entityIdForResource(type, id);
  if (!entityId) return;
  const db = await getDb(runtimeEnv);
  const edges = await db.select({
    sourceId: directoryRelationships.sourceId,
    targetId: directoryRelationships.targetId,
  }).from(directoryRelationships);
  const related = new Set<string>();
  for (const edge of edges) {
    if (edge.sourceId === entityId) related.add(edge.targetId);
    if (edge.targetId === entityId) related.add(edge.sourceId);
  }
  for (const relatedId of related) {
    const resource = resourceFromEntityId(relatedId);
    if (!resource || (resource.type === type && resource.id === id)) continue;
    await openReviewFlag(
      resource.type,
      resource.id,
      'dependency-change',
      `A linked resource (${type.replace('_', ' ')} ${id}) was marked ${type === 'guide' ? 'for review' : 'changed'}.`,
      actorLogin,
      runtimeEnv,
    ).catch(() => undefined);
  }
}

export async function flagContributionReport(entityId: string | undefined, message: string, runtimeEnv?: AdminRuntimeEnv) {
  const resource = resourceFromEntityId(entityId);
  if (!resource) return;
  await openReviewFlag(resource.type, resource.id, 'reported-inaccuracy', message.slice(0, 500), null, runtimeEnv);
}

export function adminFreshnessView(result: FreshnessResult) {
  return {
    score: result.freshnessScore == null ? null : Math.round(result.freshnessScore),
    status: result.reviewStatus,
    classification: result.classification,
  };
}
