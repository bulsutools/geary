import { syncDocumentIssuer, syncGuideReferences } from '#lib/server/directories/sync-references';
import { mapPaths } from '#lib/server/db/schema';
import { structuredCollection } from '#lib/directory-collections';
import { directoryColumnsSchema, defaultColumns, groupCellSchema, type DirectoryCells, type DirectoryColumn } from '#lib/directory-columns';
import { validateGuideCardResources } from '#lib/server/guide-card-resolution';
import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { z } from 'zod';
import { CALENDAR_CATEGORY_MAP, type CalendarCategory } from '#lib/calendar-types';
import { LOCATION_CATEGORY_LABELS, type LocationCategory } from '#lib/map-types';
import { normalizeFreshnessMode, type FreshnessMode } from '#lib/freshness';
import { CATEGORY_ICONS, normalizeCategory, type CategoryIcon } from '../../../data/categories';
import {
  hashInviteToken,
  hashPassword,
  verifyPassword,
} from '#lib/server/auth';
import { invalidatePublicCaches, type CachePurgeEnv } from '#lib/server/cache-purge';
import { getDb, type DbEnv, type GearyDb } from '#lib/server/db';
import {
  adminAuditLogs,
  adminUsers,
  articles,
  calendarEvents,
  calendarMeta,
  categorySettings,
  editorInvites,
  editorUsers,
  documents,
  directoryCollections,
  directoryRecords,
  mapBuildings,
  mapColleges,
  mapConfig,
  mapGates,
  mapLocations,
  mapParks,
} from '#lib/server/db/schema';
import {
  documentSchema,
  type DocumentFrontmatter,
} from '#lib/document-schema';
import {
  customRecordSchema,
  directoryLinkSchema,
  directorySourceSchema,
  officeRecordSchema,
  programRecordSchema,
  studentOrgRecordSchema,
  type DirectorySource,
} from '#lib/directory-schema';
import { ensureDocumentsSeeded } from '#lib/server/repositories/documents';
import { ensureDirectoriesSeeded } from '#lib/server/repositories/directories';
import { compileArticle } from '#lib/server/markdown';

export type AdminRuntimeEnv = DbEnv & CachePurgeEnv;

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

async function recordAudit(
  db: Pick<GearyDb, 'insert'>,
  entry: {
    actorLogin: string;
    action: 'create' | 'update' | 'delete';
    entityType:
      | 'article'
      | 'document'
      | 'directory_collection'
      | 'directory_record'
      | 'calendar_event'
      | 'calendar_meta'
      | 'map_building'
      | 'map_location'
      | 'map_college'
      | 'map_park'
      | 'map_gate'
      | 'map_config'
      | 'admin_user'
      | 'editor_user'
      | 'editor_invite';
    entityId: string;
    summary: string;
  },
) {
  await db.insert(adminAuditLogs).values({
    ...entry,
    createdAt: new Date().toISOString(),
  });
}

const CONTENT_ENTITY_TYPES = [
  'article',
  'document',
  'directory_collection',
  'directory_record',
  'calendar_event',
  'calendar_meta',
  'map_building',
  'map_location',
  'map_college',
  'map_park',
  'map_gate',
  'map_config',
] as const;

export async function listAdminOverviewActivity(runtimeEnv?: AdminRuntimeEnv, contentOnly = false, limit = 25) {
  const db = await getDb(runtimeEnv);
  const query = db.select().from(adminAuditLogs);
  return (contentOnly ? query.where(inArray(adminAuditLogs.entityType, [...CONTENT_ENTITY_TYPES])) : query)
    .orderBy(desc(adminAuditLogs.createdAt), desc(adminAuditLogs.id))
    .limit(limit);
}

export async function getAdminOverview(
  runtimeEnv?: AdminRuntimeEnv,
  options?: { contentOnly?: boolean },
) {
  const db = await getDb(runtimeEnv);
  const contentOnly = Boolean(options?.contentOnly);
  type OverviewCounts = Record<'articles' | 'documents' | 'directories' | 'events' | 'buildings' | 'locations' | 'users', number>;
  const users = contentOnly ? sql`0` : sql`(select count(*) from ${adminUsers})`;
  const [counts, logs] = await Promise.all([
    db.get<OverviewCounts>(sql`select
      (select count(*) from ${articles}) as articles,
      (select count(*) from ${documents}) as documents,
      (select count(*) from ${directoryCollections}) as directories,
      (select count(*) from ${calendarEvents}) as events,
      (select count(*) from ${mapBuildings}) as buildings,
      (select count(*) from ${mapLocations}) as locations,
      ${users} as users`),
    listAdminOverviewActivity(runtimeEnv, contentOnly),
  ]);

  return { counts: counts ?? { articles: 0, documents: 0, directories: 0, events: 0, buildings: 0, locations: 0, users: 0 }, logs };
}

export async function upsertArticle(
  input: {
    slug: string;
    title: string;
    category: string;
    categoryIcon?: string;
    updatedDate: string;
    source?: string;
    sourceUrl?: string;
    sources?: Array<{ label: string; url?: string }>;
    freshnessMode?: FreshnessMode | string;
    verifiedBy?: string | null;
    body: string;
    isNew?: boolean;
  },
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
) {
  const slug = input.slug.trim().toLowerCase();
  if (!slugPattern.test(slug)) {
    throw new Error('Slug must use lowercase letters, numbers, and hyphens only.');
  }

  const parsed = compileArticle(
    slug,
    {
      title: input.title,
      category: input.category,
      ...(input.categoryIcon ? { categoryIcon: input.categoryIcon } : {}),
      updatedDate: input.updatedDate || new Date().toISOString().slice(0, 10),
      ...(input.source ? { source: input.source } : {}),
      ...(input.sourceUrl ? { sourceUrl: input.sourceUrl } : {}),
      ...(input.sources && input.sources.length > 0 ? { sources: input.sources } : {}),
    },
    input.body,
  );

  const db = await getDb(runtimeEnv);
  const [existing] = await db.select({ slug: articles.slug }).from(articles).where(eq(articles.slug, slug)).limit(1);
  if (input.isNew && existing) {
    throw new Error(`An article with slug "${slug}" already exists.`);
  }

  const row = {
    slug: parsed.slug,
    title: parsed.data.title,
    category: parsed.data.category,
    categoryIcon: parsed.data.categoryIcon ?? null,
    updatedDate: parsed.data.updatedDate.toISOString(),
    source: parsed.data.source ?? null,
    sourceUrl: parsed.data.sourceUrl ?? null,
    sourcesJson: parsed.data.sources ? JSON.stringify(parsed.data.sources) : null,
    freshnessMode: normalizeFreshnessMode(input.freshnessMode),
    ...(input.verifiedBy !== undefined ? { verifiedBy: input.verifiedBy } : {}),
    body: parsed.body,
    html: parsed.html,
    headingsJson: JSON.stringify(parsed.headings),
    preview: parsed.preview,
  };

  await db.transaction(async (tx) => {
    const [previous] = await tx.select().from(articles).where(eq(articles.slug, slug)).limit(1);
    if (input.isNew && previous) throw new Error(`An article with slug "${slug}" already exists.`);
    await tx.insert(articles).values(row).onConflictDoUpdate({ target: articles.slug, set: row });
    await validateGuideCardResources(tx, row.html, previous?.html);
    await syncGuideReferences(tx, slug, row.html);
  });

  await recordAudit(db, {
    actorLogin,
    action: existing ? 'update' : 'create',
    entityType: 'article',
    entityId: slug,
    summary: `${existing ? 'Updated' : 'Created'} article "${parsed.data.title}"${input.verifiedBy === null ? ' (verification removed)' : input.verifiedBy ? ` (verified by ${input.verifiedBy})` : ''}`,
  });

  await invalidatePublicCaches(runtimeEnv);
  return parsed;
}

export async function verifyArticleToday(
  slug: string,
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
): Promise<string> {
  const db = await getDb(runtimeEnv);
  const [existing] = await db.select().from(articles).where(eq(articles.slug, slug)).limit(1);
  if (!existing) throw new Error('Article not found.');

  const verifiedDate = new Date().toISOString();
  await db.update(articles).set({ updatedDate: verifiedDate }).where(eq(articles.slug, slug));
  await recordAudit(db, {
    actorLogin,
    action: 'update',
    entityType: 'article',
    entityId: slug,
    summary: `Verified article "${existing.title}" as current`,
  });
  await invalidatePublicCaches(runtimeEnv);
  return verifiedDate;
}

export async function deleteArticle(slug: string, actorLogin: string, runtimeEnv?: AdminRuntimeEnv) {
  const db = await getDb(runtimeEnv);
  const [existing] = await db.select().from(articles).where(eq(articles.slug, slug)).limit(1);
  if (!existing) throw new Error('Article not found.');

  await db.delete(articles).where(eq(articles.slug, slug));
  await recordAudit(db, {
    actorLogin,
    action: 'delete',
    entityType: 'article',
    entityId: slug,
    summary: `Deleted article "${existing.title}"`,
  });
  await invalidatePublicCaches(runtimeEnv);
}

export async function updateArticleCategory(
  input: { currentSlug: string; nextSlug: string; icon?: string; defaultFreshnessMode?: string },
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
) {
  const currentSlug = normalizeCategory(input.currentSlug);
  const nextSlug = normalizeCategory(input.nextSlug);
  if (!currentSlug || !nextSlug) {
    throw new Error('Category slug cannot be empty.');
  }
  const icon = input.icon?.trim();
  if (icon && !(CATEGORY_ICONS as readonly string[]).includes(icon)) {
    throw new Error('Invalid category icon.');
  }
  const defaultFreshnessMode = normalizeFreshnessMode(input.defaultFreshnessMode);

  const db = await getDb(runtimeEnv);
  const matching = await db
    .select({ slug: articles.slug })
    .from(articles)
    .where(eq(articles.category, currentSlug));
  if (matching.length === 0) {
    throw new Error('Category not found.');
  }

  await db
    .update(articles)
    .set({
      category: nextSlug,
      ...(icon ? { categoryIcon: icon as CategoryIcon } : {}),
    })
    .where(eq(articles.category, currentSlug));

  if (currentSlug !== nextSlug) {
    await db.delete(categorySettings).where(eq(categorySettings.slug, currentSlug));
  }
  await db
    .insert(categorySettings)
    .values({
      slug: nextSlug,
      defaultFreshnessMode,
      updatedAt: new Date().toISOString(),
    })
    .onConflictDoUpdate({
      target: categorySettings.slug,
      set: {
        defaultFreshnessMode,
        updatedAt: new Date().toISOString(),
      },
    });

  await recordAudit(db, {
    actorLogin,
    action: 'update',
    entityType: 'article',
    entityId: nextSlug,
    summary:
      currentSlug === nextSlug
        ? `Updated category "${nextSlug}"`
        : `Renamed category "${currentSlug}" to "${nextSlug}" (${matching.length} articles)`,
  });
  await invalidatePublicCaches(runtimeEnv);
}

const calendarMetaSchema = z.object({
  academicYear: z.string().trim().min(1),
  sourceLabel: z.string().trim().min(1),
  sourceUrl: z.url({ protocol: /^https?$/ }),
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
    await tx.insert(calendarMeta).values({ id: previous?.id ?? 'ay-2026-2027', ...data })
      .onConflictDoUpdate({ target: calendarMeta.id, set: data });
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
  await recordAudit(db, {
    actorLogin,
    action: 'delete',
    entityType: 'calendar_event',
    entityId: id,
    summary: `Deleted event "${existing.title}"`,
  });
  await invalidatePublicCaches(runtimeEnv);
}

const svgPathSchema = z
  .string()
  .trim()
  .min(1, 'SVG path is required')
  .regex(/^[MmLlHhVvCcSsQqTtAaZz0-9.,\s+-]+$/, 'SVG path contains unsupported characters.');

const buildingCreateSchema = z.object({
  id: z.string().trim().regex(slugPattern, 'Building ID must use lowercase letters, numbers, and hyphens.'),
  name: z.string().trim().min(1),
  shortLabel: z.string().trim().min(1),
  interactive: z.boolean(),
  floors: z.number().int().nullable(),
  summary: z.string().trim().min(1),
  svgPath: svgPathSchema,
  centerX: z.number().finite(),
  centerY: z.number().finite(),
});

export async function createMapBuilding(
  input: z.input<typeof buildingCreateSchema>,
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
) {
  const data = buildingCreateSchema.parse(input);
  const db = await getDb(runtimeEnv);
  const [existing] = await db.select().from(mapBuildings).where(eq(mapBuildings.id, data.id)).limit(1);
  if (existing) throw new Error(`Building "${data.id}" already exists.`);

  const [maxRow] = await db
    .select({ maxSort: sql<number>`coalesce(max(${mapBuildings.sortOrder}), -1)` })
    .from(mapBuildings);
  const sortOrder = (maxRow?.maxSort ?? -1) + 1;

  await db.insert(mapBuildings).values({
    id: data.id,
    name: data.name,
    shortLabel: data.shortLabel,
    interactive: data.interactive,
    floors: data.floors,
    svgPath: data.svgPath,
    centerX: data.centerX,
    centerY: data.centerY,
    summary: data.summary,
    sortOrder,
  });

  await recordAudit(db, {
    actorLogin,
    action: 'create',
    entityType: 'map_building',
    entityId: data.id,
    summary: `Created building "${data.name}"`,
  });
  await invalidatePublicCaches(runtimeEnv);
}

const buildingUpdateSchema = z.object({
  id: z.string().trim().min(1),
  name: z.string().trim().min(1),
  shortLabel: z.string().trim().min(1),
  interactive: z.boolean(),
  floors: z.number().int().nullable(),
  summary: z.string().trim().min(1),
  svgPath: svgPathSchema.optional(),
  centerX: z.number().finite().optional(),
  centerY: z.number().finite().optional(),
});

export async function updateMapBuilding(
  input: z.input<typeof buildingUpdateSchema>,
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
) {
  await updateMapBuildings([input], actorLogin, runtimeEnv);
}

export async function updateMapBuildings(
  inputs: z.input<typeof buildingUpdateSchema>[],
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
) {
  if (!inputs.length) return;
  const buildings = z.array(buildingUpdateSchema).parse(inputs);
  const db = await getDb(runtimeEnv);
  await db.transaction(async (tx) => {
    for (const { id, ...data } of buildings) {
      const updated = await tx.update(mapBuildings).set(data)
        .where(eq(mapBuildings.id, id)).returning({ id: mapBuildings.id });
      if (!updated.length) throw new Error('Building not found.');
      await recordAudit(tx, {
        actorLogin, action: 'update', entityType: 'map_building', entityId: id,
        summary: `Updated building "${data.name}"`,
      });
    }
  });
  await invalidatePublicCaches(runtimeEnv);
}

export async function deleteMapBuilding(
  id: string,
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
) {
  const db = await getDb(runtimeEnv);
  const [existing] = await db.select().from(mapBuildings).where(eq(mapBuildings.id, id)).limit(1);
  if (!existing) throw new Error('Building not found.');

  await db.delete(mapBuildings).where(eq(mapBuildings.id, id));
  await recordAudit(db, {
    actorLogin,
    action: 'delete',
    entityType: 'map_building',
    entityId: id,
    summary: `Deleted building "${existing.name}"`,
  });
  await invalidatePublicCaches(runtimeEnv);
}

const mapCollegeSchema = z.object({
  buildingId: z.string().trim().min(1),
  collegeId: z.string().trim().min(1),
  name: z.string().trim().min(1),
  keywords: z.array(z.string().trim().min(1)).default([]),
});

export async function upsertMapCollege(
  input: z.input<typeof mapCollegeSchema>,
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
) {
  const data = mapCollegeSchema.parse(input);
  const compositeId = `${data.buildingId}::${data.collegeId}`;
  const db = await getDb(runtimeEnv);
  const [existing] = await db.select().from(mapColleges).where(eq(mapColleges.id, compositeId)).limit(1);

  let sortOrder = existing?.sortOrder;
  if (sortOrder === undefined) {
    const [maxRow] = await db
      .select({ maxSort: sql<number>`coalesce(max(${mapColleges.sortOrder}), -1)` })
      .from(mapColleges)
      .where(eq(mapColleges.buildingId, data.buildingId));
    sortOrder = (maxRow?.maxSort ?? -1) + 1;
  }

  const row = {
    id: compositeId,
    buildingId: data.buildingId,
    name: data.name,
    keywordsJson: JSON.stringify(data.keywords),
    sortOrder,
  };

  await db.insert(mapColleges).values(row).onConflictDoUpdate({ target: mapColleges.id, set: row });
  await recordAudit(db, {
    actorLogin,
    action: existing ? 'update' : 'create',
    entityType: 'map_college',
    entityId: compositeId,
    summary: `${existing ? 'Updated' : 'Added'} college "${data.name}" in ${data.buildingId}`,
  });
  await invalidatePublicCaches(runtimeEnv);
}

export async function deleteMapCollege(
  buildingId: string,
  collegeId: string,
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
) {
  const compositeId = `${buildingId}::${collegeId}`;
  const db = await getDb(runtimeEnv);
  const [existing] = await db.select().from(mapColleges).where(eq(mapColleges.id, compositeId)).limit(1);
  if (!existing) throw new Error('College not found.');

  await db.delete(mapColleges).where(eq(mapColleges.id, compositeId));
  await recordAudit(db, {
    actorLogin,
    action: 'delete',
    entityType: 'map_college',
    entityId: compositeId,
    summary: `Deleted college "${existing.name}" from ${buildingId}`,
  });
  await invalidatePublicCaches(runtimeEnv);
}

const mapParkSchema = z.object({
  id: z.number().int().positive().optional(),
  name: z.string().trim().min(1),
  svgPath: svgPathSchema,
  centerX: z.number().finite(),
  centerY: z.number().finite(),
});

export async function upsertMapPark(
  input: z.input<typeof mapParkSchema>,
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
): Promise<number> {
  const data = mapParkSchema.parse(input);
  const db = await getDb(runtimeEnv);

  if (data.id) {
    const [existing] = await db.select().from(mapParks).where(eq(mapParks.id, data.id)).limit(1);
    if (!existing) throw new Error('Park not found.');
    await db
      .update(mapParks)
      .set({
        name: data.name,
        svgPath: data.svgPath,
        centerX: data.centerX,
        centerY: data.centerY,
      })
      .where(eq(mapParks.id, data.id));
    await recordAudit(db, {
      actorLogin,
      action: 'update',
      entityType: 'map_park',
      entityId: String(data.id),
      summary: `Updated park "${data.name}"`,
    });
    await invalidatePublicCaches(runtimeEnv);
    return data.id;
  }

  const [maxRow] = await db
    .select({ maxSort: sql<number>`coalesce(max(${mapParks.sortOrder}), -1)` })
    .from(mapParks);
  const sortOrder = (maxRow?.maxSort ?? -1) + 1;
  const [inserted] = await db
    .insert(mapParks)
    .values({
      name: data.name,
      svgPath: data.svgPath,
      centerX: data.centerX,
      centerY: data.centerY,
      sortOrder,
    })
    .returning({ id: mapParks.id });

  const newId = inserted?.id ?? 0;
  await recordAudit(db, {
    actorLogin,
    action: 'create',
    entityType: 'map_park',
    entityId: String(newId),
    summary: `Created park "${data.name}"`,
  });
  await invalidatePublicCaches(runtimeEnv);
  return newId;
}

export async function deleteMapPark(id: number, actorLogin: string, runtimeEnv?: AdminRuntimeEnv) {
  const db = await getDb(runtimeEnv);
  const [existing] = await db.select().from(mapParks).where(eq(mapParks.id, id)).limit(1);
  if (!existing) throw new Error('Park not found.');
  await db.delete(mapParks).where(eq(mapParks.id, id));
  await recordAudit(db, {
    actorLogin,
    action: 'delete',
    entityType: 'map_park',
    entityId: String(id),
    summary: `Deleted park "${existing.name}"`,
  });
  await invalidatePublicCaches(runtimeEnv);
}

const mapGateSchema = z.object({
  id: z.number().int().positive().optional(),
  kind: z.enum(['gate', 'building-entrance']).optional(),
  name: z.string().trim().min(1),
  x: z.number().finite(),
  y: z.number().finite(),
});

export async function upsertMapGate(
  input: z.input<typeof mapGateSchema>,
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
): Promise<number> {
  const data = mapGateSchema.parse(input);
  const db = await getDb(runtimeEnv);

  if (data.id) {
    const [existing] = await db.select().from(mapGates).where(eq(mapGates.id, data.id)).limit(1);
    if (!existing) throw new Error('Gate not found.');
    await db
      .update(mapGates)
      .set({ name: data.name, x: data.x, y: data.y, ...(data.kind ? { kind: data.kind } : {}) })
      .where(eq(mapGates.id, data.id));
    await recordAudit(db, {
      actorLogin,
      action: 'update',
      entityType: 'map_gate',
      entityId: String(data.id),
      summary: `Updated ${((data.kind ?? existing.kind) === 'building-entrance') ? 'building entrance' : 'gate'} "${data.name}"`,
    });
    await invalidatePublicCaches(runtimeEnv);
    return data.id;
  }

  const [maxRow] = await db
    .select({ maxSort: sql<number>`coalesce(max(${mapGates.sortOrder}), -1)` })
    .from(mapGates);
  const sortOrder = (maxRow?.maxSort ?? -1) + 1;
  const [inserted] = await db
    .insert(mapGates)
    .values({ name: data.name, x: data.x, y: data.y, kind: data.kind ?? 'gate', sortOrder })
    .returning({ id: mapGates.id });

  const newId = inserted?.id ?? 0;
  await recordAudit(db, {
    actorLogin,
    action: 'create',
    entityType: 'map_gate',
    entityId: String(newId),
    summary: `Created ${data.kind === 'building-entrance' ? 'building entrance' : 'gate'} "${data.name}"`,
  });
  await invalidatePublicCaches(runtimeEnv);
  return newId;
}

export async function deleteMapGate(id: number, actorLogin: string, runtimeEnv?: AdminRuntimeEnv) {
  const db = await getDb(runtimeEnv);
  const [existing] = await db.select().from(mapGates).where(eq(mapGates.id, id)).limit(1);
  if (!existing) throw new Error('Gate not found.');
  await db.delete(mapGates).where(eq(mapGates.id, id));
  await recordAudit(db, {
    actorLogin,
    action: 'delete',
    entityType: 'map_gate',
    entityId: String(id),
    summary: `Deleted ${existing.kind === 'building-entrance' ? 'building entrance' : 'gate'} "${existing.name}"`,
  });
  await invalidatePublicCaches(runtimeEnv);
}

const mapPathsSchema = z.object({
  paths: z.array(svgPathSchema),
  campus2Paths: z.array(svgPathSchema).optional(),
});

export async function updateMapConfigPaths(
  input: z.input<typeof mapPathsSchema>,
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
) {
  const data = mapPathsSchema.parse(input);
  const db = await getDb(runtimeEnv);
  const [existing] = await db.select().from(mapConfig).where(eq(mapConfig.id, 'default')).limit(1);
  if (!existing) throw new Error('Map configuration not found.');

  await db.transaction(async (tx) => {
    for (const [campus, paths] of [['main', data.paths], ['campus2', data.campus2Paths]] as const) {
      if (!paths) continue;
      const previous = await tx.select().from(mapPaths).where(eq(mapPaths.campus, campus)).orderBy(asc(mapPaths.sortOrder));
      const remaining = new Map(previous.map((path) => [path.id, path]));
      // Reserve unchanged paths before assigning IDs to edited paths.
      const ids = paths.map((path) => {
        const match = [...remaining.values()].find((item) => item.svgPath === path);
        if (match) remaining.delete(match.id);
        return match?.id;
      });
      for (let index = 0; index < paths.length; index++) {
        const unchangedId = ids[index];
        const previousAtIndex = previous[index];
        const reused = previousAtIndex && remaining.has(previousAtIndex.id) ? previousAtIndex : [...remaining.values()][0];
        const id = unchangedId ?? reused?.id ?? crypto.randomUUID();
        if (!unchangedId) remaining.delete(id);
        await tx.insert(mapPaths).values({ id, campus, svgPath: paths[index]!, sortOrder: index })
          .onConflictDoUpdate({ target: mapPaths.id, set: { svgPath: paths[index]!, sortOrder: index } });
      }
      for (const id of remaining.keys()) await tx.delete(mapPaths).where(eq(mapPaths.id, id));
    }
  });

  await recordAudit(db, {
    actorLogin,
    action: 'update',
    entityType: 'map_config',
    entityId: 'default',
    summary: `Updated campus walkway paths (${data.paths.length} paths)`,
  });
  await invalidatePublicCaches(runtimeEnv);
}

const mapLocationSchema = z.object({
  buildingId: z.string().trim().min(1),
  locationId: z.string().trim().min(1),
  name: z.string().trim().min(1),
  floor: z.string().trim().optional(),
  category: z.string().refine((v): v is LocationCategory => v in LOCATION_CATEGORY_LABELS, 'Invalid category'),
  keywords: z.array(z.string().trim().min(1)).default([]),
  notes: z.string().trim().optional(),
  articleSlug: z.string().trim().optional(),
});

export async function upsertMapLocation(
  input: z.input<typeof mapLocationSchema>,
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
) {
  const data = mapLocationSchema.parse(input);
  const compositeId = `${data.buildingId}::${data.locationId}`;
  const db = await getDb(runtimeEnv);

  const [existing] = await db
    .select()
    .from(mapLocations)
    .where(eq(mapLocations.id, compositeId))
    .limit(1);

  let sortOrder = existing?.sortOrder;
  if (sortOrder === undefined) {
    const [maxRow] = await db
      .select({ maxSort: sql<number>`coalesce(max(${mapLocations.sortOrder}), -1)` })
      .from(mapLocations)
      .where(eq(mapLocations.buildingId, data.buildingId));
    sortOrder = (maxRow?.maxSort ?? -1) + 1;
  }

  const row = {
    id: compositeId,
    buildingId: data.buildingId,
    name: data.name,
    floor: data.floor || null,
    category: data.category,
    keywordsJson: JSON.stringify(data.keywords),
    notes: data.notes || null,
    articleSlug: data.articleSlug ?? existing?.articleSlug ?? null,
    sortOrder,
  };

  await db.insert(mapLocations).values(row).onConflictDoUpdate({ target: mapLocations.id, set: row });

  await recordAudit(db, {
    actorLogin,
    action: existing ? 'update' : 'create',
    entityType: 'map_location',
    entityId: compositeId,
    summary: `${existing ? 'Updated' : 'Added'} location "${data.name}" in ${data.buildingId}`,
  });
  await invalidatePublicCaches(runtimeEnv);
}

export async function deleteMapLocation(
  buildingId: string,
  locationId: string,
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
) {
  const compositeId = `${buildingId}::${locationId}`;
  const db = await getDb(runtimeEnv);
  const [existing] = await db.select().from(mapLocations).where(eq(mapLocations.id, compositeId)).limit(1);
  if (!existing) throw new Error('Location not found.');

  await db.delete(mapLocations).where(eq(mapLocations.id, compositeId));
  await recordAudit(db, {
    actorLogin,
    action: 'delete',
    entityType: 'map_location',
    entityId: compositeId,
    summary: `Deleted location "${existing.name}" from ${buildingId}`,
  });
  await invalidatePublicCaches(runtimeEnv);
}

const INVITE_TTL_MS = 1000 * 60 * 60 * 48; // 48 hours

function normalizeEmail(raw: string): string {
  const normalized = raw.trim().toLowerCase();
  if (!normalized || normalized.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    throw new Error('Invalid email address.');
  }
  return normalized;
}

export async function listAdminUsers(runtimeEnv?: AdminRuntimeEnv) {
  const db = await getDb(runtimeEnv);
  return db.select().from(adminUsers).where(eq(adminUsers.role, 'admin'));
}

export async function upsertAdminUser(
  githubLogin: string,
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
) {
  const normalized = githubLogin.trim().replace(/^@/, '').toLowerCase();
  if (!normalized || !/^[a-z0-9-]+$/.test(normalized)) {
    throw new Error('Invalid GitHub username.');
  }
  const db = await getDb(runtimeEnv);
  const [existing] = await db
    .select()
    .from(adminUsers)
    .where(eq(adminUsers.githubLogin, normalized))
    .limit(1);

  await db
    .insert(adminUsers)
    .values({
      githubLogin: normalized,
      role: 'admin',
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    })
    .onConflictDoUpdate({
      target: adminUsers.githubLogin,
      set: { role: 'admin' },
    });

  await recordAudit(db, {
    actorLogin,
    action: existing ? 'update' : 'create',
    entityType: 'admin_user',
    entityId: normalized,
    summary: `${existing ? 'Updated' : 'Added'} @${normalized} as admin`,
  });
}

export async function deleteAdminUser(
  githubLogin: string,
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
) {
  const normalized = githubLogin.trim().replace(/^@/, '').toLowerCase();
  const normalizedActor = actorLogin.trim().replace(/^@/, '').toLowerCase();
  if (!normalized) {
    throw new Error('Invalid GitHub username.');
  }
  if (normalized === normalizedActor) {
    throw new Error('You cannot remove your own account.');
  }
  const db = await getDb(runtimeEnv);
  const [target] = await db
    .select()
    .from(adminUsers)
    .where(eq(adminUsers.githubLogin, normalized))
    .limit(1);
  if (target?.role === 'admin') {
    const admins = await db
      .select({ githubLogin: adminUsers.githubLogin })
      .from(adminUsers)
      .where(eq(adminUsers.role, 'admin'));
    if (admins.length <= 1) {
      throw new Error('Cannot remove the last remaining admin.');
    }
  }
  await db.delete(adminUsers).where(eq(adminUsers.githubLogin, normalized));
  await recordAudit(db, {
    actorLogin,
    action: 'delete',
    entityType: 'admin_user',
    entityId: normalized,
    summary: `Removed @${normalized}`,
  });
}

export async function listEditorUsers(runtimeEnv?: AdminRuntimeEnv) {
  const db = await getDb(runtimeEnv);
  return db
    .select({
      id: editorUsers.id,
      email: editorUsers.email,
      invitedBy: editorUsers.invitedBy,
      createdAt: editorUsers.createdAt,
    })
    .from(editorUsers)
    .orderBy(desc(editorUsers.createdAt));
}

export async function listPendingEditorInvites(runtimeEnv?: AdminRuntimeEnv) {
  const db = await getDb(runtimeEnv);
  const nowIso = new Date().toISOString();
  const rows = await db
    .select({
      id: editorInvites.id,
      email: editorInvites.email,
      expiresAt: editorInvites.expiresAt,
      createdBy: editorInvites.createdBy,
      createdAt: editorInvites.createdAt,
    })
    .from(editorInvites)
    .where(isNull(editorInvites.usedAt))
    .orderBy(desc(editorInvites.createdAt));
  return rows.filter((row) => row.expiresAt > nowIso);
}

export async function createEditorInvite(
  rawEmail: string,
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
): Promise<{ id: string; email: string; rawToken: string; expiresAt: string }> {
  const email = normalizeEmail(rawEmail);
  const db = await getDb(runtimeEnv);

  const [existingEditor] = await db
    .select({ id: editorUsers.id })
    .from(editorUsers)
    .where(eq(editorUsers.email, email))
    .limit(1);
  if (existingEditor) {
    throw new Error(`An editor account for ${email} already exists.`);
  }

  const rawBytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = '';
  for (const b of rawBytes) binary += String.fromCharCode(b);
  const rawToken = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const tokenHash = await hashInviteToken(rawToken);

  const now = Date.now();
  const id = crypto.randomUUID();
  const createdAt = new Date(now).toISOString();
  const expiresAt = new Date(now + INVITE_TTL_MS).toISOString();

  await db.insert(editorInvites).values({
    id,
    email,
    tokenHash,
    expiresAt,
    usedAt: null,
    createdBy: actorLogin,
    createdAt,
  });

  await recordAudit(db, {
    actorLogin,
    action: 'create',
    entityType: 'editor_invite',
    entityId: id,
    summary: `Invited editor ${email}`,
  });

  return { id, email, rawToken, expiresAt };
}

export async function revokeEditorInvite(
  id: string,
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
) {
  if (!id.trim()) throw new Error('Invalid invite ID.');
  const db = await getDb(runtimeEnv);
  const [existing] = await db
    .select({ id: editorInvites.id, email: editorInvites.email })
    .from(editorInvites)
    .where(eq(editorInvites.id, id))
    .limit(1);
  if (!existing) return;

  await db.delete(editorInvites).where(eq(editorInvites.id, id));
  await recordAudit(db, {
    actorLogin,
    action: 'delete',
    entityType: 'editor_invite',
    entityId: id,
    summary: `Revoked invite for ${existing.email}`,
  });
}

export async function deleteEditorUser(
  id: string,
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
) {
  if (!id.trim()) throw new Error('Invalid editor ID.');
  const db = await getDb(runtimeEnv);
  const [existing] = await db
    .select({ id: editorUsers.id, email: editorUsers.email })
    .from(editorUsers)
    .where(eq(editorUsers.id, id))
    .limit(1);
  if (!existing) return;

  await db.delete(editorUsers).where(eq(editorUsers.id, id));
  await recordAudit(db, {
    actorLogin,
    action: 'delete',
    entityType: 'editor_user',
    entityId: id,
    summary: `Removed editor ${existing.email}`,
  });
}

export async function getValidEditorInvite(rawToken: string, runtimeEnv?: AdminRuntimeEnv) {
  if (!rawToken.trim()) return null;
  const tokenHash = await hashInviteToken(rawToken.trim());
  const db = await getDb(runtimeEnv);
  const [invite] = await db
    .select()
    .from(editorInvites)
    .where(and(eq(editorInvites.tokenHash, tokenHash), isNull(editorInvites.usedAt)))
    .limit(1);

  if (!invite || invite.expiresAt <= new Date().toISOString()) {
    return null;
  }
  return invite;
}

export async function acceptEditorInvite(
  rawToken: string,
  password: string,
  runtimeEnv?: AdminRuntimeEnv,
): Promise<{ email: string }> {
  const invite = await getValidEditorInvite(rawToken, runtimeEnv);
  if (!invite) {
    throw new Error('This invite link is invalid or has expired.');
  }

  const passwordHash = await hashPassword(password);
  const db = await getDb(runtimeEnv);
  const nowIso = new Date().toISOString();

  const updated = await db
    .update(editorInvites)
    .set({ usedAt: nowIso })
    .where(and(eq(editorInvites.id, invite.id), isNull(editorInvites.usedAt)))
    .returning({ id: editorInvites.id });
  if (updated.length === 0) {
    throw new Error('This invite link has already been used.');
  }

  await db.insert(editorUsers).values({
    id: crypto.randomUUID(),
    email: invite.email,
    passwordHash,
    invitedBy: invite.createdBy,
    createdAt: nowIso,
  });

  await recordAudit(db, {
    actorLogin: invite.email,
    action: 'create',
    entityType: 'editor_user',
    entityId: invite.email,
    summary: `Accepted editor invite for ${invite.email}`,
  });

  return { email: invite.email };
}

export async function authenticateEditor(
  rawEmail: string,
  password: string,
  runtimeEnv?: AdminRuntimeEnv,
): Promise<{ email: string } | null> {
  const trimmedEmail = rawEmail.trim().toLowerCase();
  if (!trimmedEmail || !password) return null;

  const db = await getDb(runtimeEnv);
  const [editor] = await db
    .select()
    .from(editorUsers)
    .where(eq(editorUsers.email, trimmedEmail))
    .limit(1);
  if (!editor) return null;

  const ok = await verifyPassword(password, editor.passwordHash);
  return ok ? { email: editor.email } : null;
}

const accountProfileSchema = z.object({
  firstName: z.string().trim().max(100),
  lastName: z.string().trim().max(100),
  position: z.string().trim().max(120),
});

export interface AccountProfile {
  firstName: string;
  lastName: string;
  position: string;
}

export async function getAccountProfile(
  actor: { githubLogin: string; role: 'admin' | 'editor' },
  runtimeEnv?: AdminRuntimeEnv,
): Promise<AccountProfile> {
  const db = await getDb(runtimeEnv);
  const identifier = actor.githubLogin.trim().toLowerCase();

  if (actor.role === 'editor') {
    const [row] = await db
      .select({
        firstName: editorUsers.firstName,
        lastName: editorUsers.lastName,
        position: editorUsers.position,
      })
      .from(editorUsers)
      .where(eq(editorUsers.email, identifier))
      .limit(1);
    return {
      firstName: row?.firstName ?? '',
      lastName: row?.lastName ?? '',
      position: row?.position ?? '',
    };
  }

  const [row] = await db
    .select({
      firstName: adminUsers.firstName,
      lastName: adminUsers.lastName,
      position: adminUsers.position,
    })
    .from(adminUsers)
    .where(eq(adminUsers.githubLogin, identifier))
    .limit(1);
  return {
    firstName: row?.firstName ?? '',
    lastName: row?.lastName ?? '',
    position: row?.position ?? '',
  };
}

export async function getArticleVerifierName(
  actor: { githubLogin: string; role: 'admin' | 'editor' },
  runtimeEnv?: AdminRuntimeEnv,
): Promise<string | null> {
  const profile = await getAccountProfile(actor, runtimeEnv);
  const name = [profile.firstName.trim(), profile.lastName.trim()].filter(Boolean).join(' ');
  return name || (actor.role === 'admin' ? `@${actor.githubLogin}` : null);
}

export async function resolveArticleVerification(
  action: string,
  actor: { githubLogin: string; role: 'admin' | 'editor' },
  runtimeEnv?: AdminRuntimeEnv,
): Promise<string | null | undefined> {
  if (action === 'unchanged') return undefined;
  if (action === 'remove') return null;
  if (action !== 'verify') throw new Error('Invalid verification action.');
  const name = await getArticleVerifierName(actor, runtimeEnv);
  if (!name) throw new Error('Add your name in Account settings before verifying an article.');
  return name;
}

export async function updateAccountProfile(
  actor: { githubLogin: string; role: 'admin' | 'editor' },
  input: z.input<typeof accountProfileSchema>,
  runtimeEnv?: AdminRuntimeEnv,
): Promise<AccountProfile> {
  const data = accountProfileSchema.parse(input);
  const db = await getDb(runtimeEnv);
  const identifier = actor.githubLogin.trim().toLowerCase();

  if (actor.role === 'editor') {
    const updated = await db
      .update(editorUsers)
      .set({
        firstName: data.firstName || null,
        lastName: data.lastName || null,
        position: data.position || null,
      })
      .where(eq(editorUsers.email, identifier))
      .returning({ id: editorUsers.id });
    if (updated.length === 0) {
      throw new Error('Editor account not found.');
    }
  } else {
    await db
      .insert(adminUsers)
      .values({
        githubLogin: identifier,
        role: 'admin',
        firstName: data.firstName || null,
        lastName: data.lastName || null,
        position: data.position || null,
        createdAt: new Date().toISOString(),
      })
      .onConflictDoUpdate({
        target: adminUsers.githubLogin,
        set: {
          firstName: data.firstName || null,
          lastName: data.lastName || null,
          position: data.position || null,
        },
      });
  }

  await recordAudit(db, {
    actorLogin: identifier,
    action: 'update',
    entityType: actor.role === 'editor' ? 'editor_user' : 'admin_user',
    entityId: identifier,
    summary: `Updated account profile for ${identifier}`,
  });

  return data;
}

export async function upsertDocument(
  input: DocumentFrontmatter,
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
) {
  const parsed = documentSchema.parse(input);
  if (!slugPattern.test(parsed.slug)) {
    throw new Error('Slug must use lowercase letters, numbers, and hyphens only.');
  }

  const db = await getDb(runtimeEnv);
  await ensureDocumentsSeeded(db);

  const existing = await db
    .select({ slug: documents.slug })
    .from(documents)
    .where(eq(documents.slug, parsed.slug))
    .limit(1);

  const values = {
    slug: parsed.slug,
    name: parsed.name,
    category: parsed.category,
    shortDescription: parsed.shortDescription,
    aliasesJson: JSON.stringify(parsed.aliases ?? []),
    summaryJson: parsed.summary ? JSON.stringify(parsed.summary) : null,
    requirementsJson: JSON.stringify(parsed.requirements ?? []),
    stepsJson: JSON.stringify(parsed.steps ?? []),
    resourcesJson: JSON.stringify(parsed.resources ?? []),
    issuingOfficeJson: parsed.issuingOffice ? JSON.stringify(parsed.issuingOffice) : null,
    noticesJson: JSON.stringify(parsed.notices ?? []),
    faqsJson: JSON.stringify(parsed.faqs ?? []),
    additionalNotesMarkdown: parsed.additionalNotesMarkdown ?? null,
    sourcesJson: JSON.stringify(parsed.sources ?? []),
    updatedDate: parsed.updatedDate,
    verifiedBy: parsed.verifiedBy ?? null,
    legacyArticleSlug: parsed.legacyArticleSlug ?? null,
  };

  await db.transaction(async (tx) => {
    await tx.insert(documents).values(values).onConflictDoUpdate({ target: documents.slug, set: values });
    await syncDocumentIssuer(tx, parsed);
  });

  await recordAudit(db, {
    actorLogin,
    action: existing.length > 0 ? 'update' : 'create',
    entityType: 'document',
    entityId: parsed.slug,
    summary: `${existing.length > 0 ? 'Updated' : 'Created'} document "${parsed.name}" (${parsed.slug})`,
  });

  await invalidatePublicCaches(runtimeEnv);
  return parsed;
}

export async function verifyDocumentToday(
  slug: string,
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
) {
  const db = await getDb(runtimeEnv);
  await ensureDocumentsSeeded(db);
  const rows = await db.select().from(documents).where(eq(documents.slug, slug)).limit(1);
  if (rows.length === 0) {
    throw new Error(`Document "${slug}" not found`);
  }

  const today = new Date().toISOString().slice(0, 10);
  await db.update(documents).set({ updatedDate: today }).where(eq(documents.slug, slug));

  await recordAudit(db, {
    actorLogin,
    action: 'update',
    entityType: 'document',
    entityId: slug,
    summary: `Confirmed document "${rows[0].name}" (${slug}) updated (${today})`,
  });

  await invalidatePublicCaches(runtimeEnv);
  return today;
}

export async function deleteDocument(
  slug: string,
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
) {
  const db = await getDb(runtimeEnv);
  await ensureDocumentsSeeded(db);
  const deleted = await db
    .delete(documents)
    .where(eq(documents.slug, slug))
    .returning({ slug: documents.slug, name: documents.name });

  if (deleted.length === 0) {
    throw new Error(`Document "${slug}" not found`);
  }

  await recordAudit(db, {
    actorLogin,
    action: 'delete',
    entityType: 'document',
    entityId: slug,
    summary: `Deleted document "${deleted[0].name}" (${slug})`,
  });

  await invalidatePublicCaches(runtimeEnv);
}

export async function createDirectoryCollection(
  input: {
    slug: string;
    title: string;
    description: string;
    icon: CategoryIcon;
    sources: DirectorySource[];
  },
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
) {
  const slug = input.slug.trim();
  if (structuredCollection(slug)) throw new Error('This directory uses its specialized editor.');
  const title = input.title.trim();
  const description = input.description.trim();
  if (!slugPattern.test(slug)) {
    throw new Error('Slug must use lowercase letters, numbers, and hyphens only.');
  }
  if (!title || !description) {
    throw new Error('Title and description are required.');
  }
  const sources = z.array(directorySourceSchema).min(1).parse(input.sources);
  const icon = CATEGORY_ICONS.includes(input.icon) ? input.icon : 'document';

  const db = await getDb(runtimeEnv);
  await ensureDirectoriesSeeded(db);

  const existing = await db
    .select({ slug: directoryCollections.slug })
    .from(directoryCollections)
    .where(eq(directoryCollections.slug, slug))
    .limit(1);
  if (existing.length > 0) {
    throw new Error(`Directory "${slug}" already exists.`);
  }

  const today = new Date().toISOString().slice(0, 10);
  await db.transaction(async (tx) => {
    await tx.insert(directoryCollections).values({
      slug,
      title,
      description,
      icon,
      columnsJson: JSON.stringify(defaultColumns),
      updatedDate: today,
      sourcesJson: JSON.stringify(sources),
    });
  });

  await recordAudit(db, {
    actorLogin,
    action: 'create',
    entityType: 'directory_collection',
    entityId: slug,
    summary: `Created directory "${title}" (${slug})`,
  });

  await invalidatePublicCaches(runtimeEnv);
  return slug;
}

export async function updateDirectoryCollection(
  input: { slug: string; columns?: DirectoryColumn[] } & ({
    title: string;
    description: string;
    updatedDate: string;
    verifiedBy?: string | null;
    sources: DirectorySource[];
    icon?: string;
    notes?: string;
    showEntryDetails?: boolean;
  } | { columns: DirectoryColumn[] }),
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
) {
  const changes: Partial<typeof directoryCollections.$inferInsert> = {};
  if ('title' in input) {
    const title = input.title.trim();
    const description = input.description.trim();
    if (!title || !description) throw new Error('Title and description are required.');
    const sources = z.array(directorySourceSchema).min(1).parse(input.sources);
    Object.assign(changes, {
      title,
      description,
      updatedDate: /^\d{4}-\d{2}-\d{2}$/.test(input.updatedDate.trim()) ? input.updatedDate.trim() : new Date().toISOString().slice(0, 10),
      verifiedBy: input.verifiedBy?.trim() || null,
      sourcesJson: JSON.stringify(sources),
      ...(input.icon !== undefined ? { icon: input.icon.trim() || 'organizations' } : {}),
      ...(input.notes !== undefined ? { notes: z.string().trim().max(6000).parse(input.notes) || null } : {}),
      ...(input.showEntryDetails !== undefined ? { showEntryDetails: input.showEntryDetails } : {}),
    });
  }
  if (input.columns !== undefined) changes.columnsJson = JSON.stringify(directoryColumnsSchema.parse(input.columns));

  const db = await getDb(runtimeEnv);
  await ensureDirectoriesSeeded(db);
  const updated = await db.transaction(async (tx) => {
    const rows = await tx
      .update(directoryCollections)
      .set(changes)
      .where(eq(directoryCollections.slug, input.slug))
      .returning({ title: directoryCollections.title });
    return rows;
  });

  if (updated.length === 0) {
    throw new Error(`Directory "${input.slug}" not found`);
  }

  await recordAudit(db, {
    actorLogin,
    action: 'update',
    entityType: 'directory_collection',
    entityId: input.slug,
    summary: `Updated directory "${updated[0]!.title}" (${input.slug})`,
  });

  await invalidatePublicCaches(runtimeEnv);
}

export async function verifyDirectoryToday(
  slug: string,
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
) {
  const db = await getDb(runtimeEnv);
  await ensureDirectoriesSeeded(db);
  const rows = await db
    .select()
    .from(directoryCollections)
    .where(eq(directoryCollections.slug, slug))
    .limit(1);
  if (rows.length === 0) {
    throw new Error(`Directory "${slug}" not found`);
  }

  const today = new Date().toISOString().slice(0, 10);
  await db
    .update(directoryCollections)
    .set({ updatedDate: today })
    .where(eq(directoryCollections.slug, slug));

  await recordAudit(db, {
    actorLogin,
    action: 'update',
    entityType: 'directory_collection',
    entityId: slug,
    summary: `Confirmed directory "${rows[0].title}" (${slug}) updated (${today})`,
  });

  await invalidatePublicCaches(runtimeEnv);
  return today;
}

/** Translate the editable table into the existing record envelope used by other consumers. */
export async function saveDirectoryTableRecord(
  slug: string, raw: unknown, actor: string, env?: AdminRuntimeEnv,
) {
  const input = z.object({
    id: z.string().min(1).max(150), name: z.string().trim().min(1).max(250),
    subtitle: z.string().trim().max(250).default(''), aliases: z.array(z.string().trim().min(1)).max(50),
    values: z.record(z.string(), z.unknown()),
  }).parse(raw);
  const { loadDirectoryBySlugFromDb } = await import('#lib/server/repositories/directories');
  const directory = await loadDirectoryBySlugFromDb(slug, env);
  if (!directory) throw new Error('Directory not found.');
  const values: DirectoryCells = {};
  for (const column of directory.columns) {
    if (column.type === 'name') continue;
    const value = input.values[column.key];
    switch (column.type) {
      case 'text': values[column.key] = z.string().trim().max(2000).parse(value ?? ''); break;
      case 'checkbox': values[column.key] = z.boolean().parse(value ?? false); break;
      case 'links': values[column.key] = z.array(directoryLinkSchema).max(20).parse(value ?? []); break;
      case 'category-college': values[column.key] = groupCellSchema.parse(value ?? { kind: 'category', value: '' }); break;
    }
  }

  const existing = directory.records.find(({ id }) => id === input.id);
  const text = (key: string) => typeof values[key] === 'string' ? values[key] : undefined;
  const group = values.group;
  const college = group && typeof group === 'object' && !Array.isArray(group) && group.kind === 'college'
    ? { name: group.name, abbr: group.abbr || group.name } : undefined;
  const category = group && typeof group === 'object' && !Array.isArray(group) && group.kind === 'category'
    ? group.value : text('category');
  const links = values.links;
  const data = {
    ...existing, ...input, values: { ...existing?.values, ...values },
    acronym: input.subtitle || undefined,
    ...(!existing || Object.hasOwn(values, 'group') ? { scope: college ? 'college-based' : 'university-wide', college } : {}),
    ...(!existing || Object.hasOwn(values, 'group') || Object.hasOwn(values, 'category') ? { category: category || undefined } : {}),
    ...(!existing || Object.hasOwn(values, 'details') ? { details: text('details') || undefined } : {}),
    ...(!existing || Object.hasOwn(values, 'campus') ? { campus: text('campus') || 'Unspecified' } : {}),
    ...(!existing || Object.hasOwn(values, 'location') ? { location: text('location') || 'Unspecified' } : {}),
    ...(!existing || Object.hasOwn(values, 'exam') ? { examType: text('exam')?.toLowerCase() === 'board' ? 'board' : 'non-board' } : {}),
    ...(!existing || Object.hasOwn(values, 'gwa') ? { minGwa: text('gwa') || 'Unspecified' } : {}),
    ...(!existing || Object.hasOwn(values, 'new') ? { isNew: values.new === true } : {}),
    ...(!existing || Object.hasOwn(values, 'links') ? { emails: [], phone: undefined, links: Array.isArray(links) ? links : [] } : {}),
  };
  return upsertDirectoryRecord(slug, data, actor, env);
}

export async function upsertDirectoryRecord(
  directorySlug: string,
  rawRecord: unknown,
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
) {
  if (structuredCollection(directorySlug)) throw new Error('Use the typed record editor for this collection.');
  const parsed =
    directorySlug === 'student-organizations'
      ? studentOrgRecordSchema.parse(rawRecord)
      : directorySlug === 'bulsu-programs-ay-2027-2028'
        ? programRecordSchema.parse(rawRecord)
        : directorySlug === 'satellite-campus-offices'
          ? officeRecordSchema.parse(rawRecord)
          : customRecordSchema.parse(rawRecord);

  const db = await getDb(runtimeEnv);
  await ensureDirectoriesSeeded(db);

  const compositeId = `${directorySlug}:${parsed.id}`;
  const existing = await db
    .select({ id: directoryRecords.id, sortOrder: directoryRecords.sortOrder })
    .from(directoryRecords)
    .where(eq(directoryRecords.id, compositeId))
    .limit(1);

  let sortOrder = existing[0]?.sortOrder;
  if (sortOrder === undefined) {
    const [maxRow] = await db
      .select({ maxSort: sql<number>`coalesce(max(${directoryRecords.sortOrder}), -1)` })
      .from(directoryRecords)
      .where(eq(directoryRecords.directorySlug, directorySlug));
    sortOrder = (maxRow?.maxSort ?? -1) + 1;
  }

  const now = new Date().toISOString();
  await db.transaction(async (tx) => {
    await tx
      .insert(directoryRecords)
      .values({
        id: compositeId,
        directorySlug,
        sortOrder,
        dataJson: JSON.stringify(parsed),
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: directoryRecords.id,
        set: {
          dataJson: JSON.stringify(parsed),
          updatedAt: now,
        },
      });
  });

  await recordAudit(db, {
    actorLogin,
    action: existing.length > 0 ? 'update' : 'create',
    entityType: 'directory_record',
    entityId: compositeId,
    summary: `${existing.length > 0 ? 'Updated' : 'Added'} record "${parsed.name}" in ${directorySlug}`,
  });

  await invalidatePublicCaches(runtimeEnv);
  return parsed;
}

export async function deleteDirectoryRecord(
  directorySlug: string,
  recordId: string,
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
) {
  const db = await getDb(runtimeEnv);
  await ensureDirectoriesSeeded(db);

  const compositeId = `${directorySlug}:${recordId}`;
  const deleted = await db
    .delete(directoryRecords)
    .where(and(eq(directoryRecords.id, compositeId), eq(directoryRecords.directorySlug, directorySlug)))
    .returning({ id: directoryRecords.id, dataJson: directoryRecords.dataJson });

  if (deleted.length === 0) {
    throw new Error(`Record "${recordId}" not found in ${directorySlug}`);
  }

  let label = recordId;
  try {
    label = (JSON.parse(deleted[0].dataJson) as { name?: string }).name ?? recordId;
  } catch {
    // fallback to id
  }

  await recordAudit(db, {
    actorLogin,
    action: 'delete',
    entityType: 'directory_record',
    entityId: compositeId,
    summary: `Deleted record "${label}" from ${directorySlug}`,
  });

  await invalidatePublicCaches(runtimeEnv);
}
