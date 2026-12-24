import { count, desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { getDb, type DbEnv } from '#lib/server/db';
import { adminAuditLogs, contributions } from '#lib/server/db/schema';
import { contributionStatuses } from '#lib/contribution-review';

export const contributionTypes = ['correction', 'topic', 'draft', 'source'] as const;

export const contributionSchema = z.object({
  type: z.enum(contributionTypes),
  message: z.string().trim().min(1).max(10000),
  sourceUrl: z.string().trim().max(2048).refine((value) => {
    if (!value) return true;
    try { return ['http:', 'https:'].includes(new URL(value).protocol); } catch { return false; }
  }, 'Enter a valid http or https link.'),
  name: z.string().trim().max(100),
  email: z.string().trim().max(254).refine((value) => !value || z.email().safeParse(value).success, 'Enter a valid email address.'),
});

export async function createContribution(input: z.input<typeof contributionSchema>, env?: DbEnv, canonicalEntityId?: string) {
  const data = contributionSchema.parse(input);
  const db = await getDb(env);
  const now = new Date().toISOString();
  await db.insert(contributions).values({
    canonicalEntityId: canonicalEntityId ?? null,
    id: crypto.randomUUID(), type: data.type, message: data.message,
    sourceUrl: data.sourceUrl || null, name: data.name || null, email: data.email || null,
    status: 'new', createdAt: now, updatedAt: now,
  });
  if (canonicalEntityId && data.type === 'correction') {
    const { flagContributionReport } = await import('#lib/server/repositories/admin/verification');
    await flagContributionReport(canonicalEntityId, data.message, env).catch(() => undefined);
  }
}

export async function listContributions(env?: DbEnv) {
  const db = await getDb(env);
  return db.select().from(contributions).orderBy(desc(contributions.createdAt));
}

export async function listContributionSummaries(env?: DbEnv) {
  const db = await getDb(env);
  return db.select({
    id: contributions.id,
    type: contributions.type,
    message: sql<string>`substr(${contributions.message}, 1, 240)`,
    name: contributions.name,
    status: contributions.status,
    createdAt: contributions.createdAt,
  }).from(contributions).orderBy(desc(contributions.createdAt));
}

export async function getContribution(id: string, env?: DbEnv) {
  const db = await getDb(env);
  const [item] = await db.select().from(contributions).where(eq(contributions.id, id)).limit(1);
  return item ?? null;
}

export async function countNewContributions(env?: DbEnv) {
  const db = await getDb(env);
  const [row] = await db.select({ total: count() }).from(contributions).where(eq(contributions.status, 'new'));
  return row?.total ?? 0;
}

export async function setContributionStatus(id: string, status: string, actor: string, env?: DbEnv) {
  const parsed = z.enum(contributionStatuses).parse(status);
  const db = await getDb(env);
  const now = new Date().toISOString();
  const updated = await db.update(contributions).set({ status: parsed, updatedAt: now }).where(eq(contributions.id, id)).returning({ id: contributions.id });
  if (!updated.length) throw new Error('Contribution not found.');
  await db.insert(adminAuditLogs).values({ actorLogin: actor, action: 'update', entityType: 'contribution', entityId: id, summary: `Changed contribution status to ${parsed}`, createdAt: now });
}

export async function deleteContribution(id: string, actor: string, env?: DbEnv) {
  const db = await getDb(env);
  const deleted = await db.delete(contributions).where(eq(contributions.id, id)).returning({ id: contributions.id });
  if (!deleted.length) throw new Error('Contribution not found.');
  await db.insert(adminAuditLogs).values({ actorLogin: actor, action: 'delete', entityType: 'contribution', entityId: id, summary: 'Deleted contribution', createdAt: new Date().toISOString() });
}
