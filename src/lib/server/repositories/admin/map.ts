import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { LOCATION_CATEGORY_LABELS, type LocationCategory } from '#lib/map-types';
import { invalidatePublicCaches } from '#lib/server/cache-purge';
import { getDb } from '#lib/server/db';
import {
  adminAuditLogs,
  mapBuildings,
  mapColleges,
  mapConfig,
  mapGates,
  mapLocations,
  mapParks,
  mapPaths,
} from '#lib/server/db/schema';
import { recordAudit, slugPattern, type AdminRuntimeEnv } from './shared';
import { clearAcreState, indexResource } from '#lib/server/directories/acre';

const svgPathSchema = z
  .string()
  .trim()
  .min(1, 'SVG path is required')
  .regex(/^[MmLlHhVvCcSsQqTtAaZz0-9.,\s+-]+$/, 'SVG path contains unsupported characters.');


function normalizeCampusId(raw?: string): string {
  const trimmed = raw?.trim() ?? '';
  return !trimmed || trimmed === 'default' ? 'main' : trimmed;
}

function campusConfigCandidates(campusId: string): string[] {
  return campusId === 'main' ? ['main', 'default'] : [campusId];
}

const buildingCreateSchema = z.object({
  id: z.string().trim().regex(slugPattern, 'Building ID must use lowercase letters, numbers, and hyphens.'),
  campusId: z.string().trim().regex(slugPattern).optional(),
  name: z.string().trim().min(1),
  shortLabel: z.string().trim().min(1),
  interactive: z.boolean(),
  floors: z.number().int().nullable(),
  summary: z.string().trim().default(''),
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
  const campusId = normalizeCampusId(data.campusId);
  const db = await getDb(runtimeEnv);
  const [existing] = await db.select().from(mapBuildings).where(eq(mapBuildings.id, data.id)).limit(1);
  if (existing) throw new Error(`Building "${data.id}" already exists.`);

  const [maxRow] = await db
    .select({ maxSort: sql<number>`coalesce(max(${mapBuildings.sortOrder}), -1)` })
    .from(mapBuildings)
    .where(inArray(mapBuildings.campusId, campusConfigCandidates(campusId)));
  const sortOrder = (maxRow?.maxSort ?? -1) + 1;

  await db.insert(mapBuildings).values({
    id: data.id,
    campusId,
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
  await indexResource(db, 'building:' + data.id);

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
  summary: z.string().trim().default(''),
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
  campusId?: string,
) {
  if (!inputs.length) return;
  const buildings = z.array(buildingUpdateSchema).parse(inputs);
  const db = await getDb(runtimeEnv);
  const ids = buildings.map((building) => building.id);
  const existing = await db.select({ id: mapBuildings.id, summary: mapBuildings.summary })
    .from(mapBuildings)
    .where(and(
      inArray(mapBuildings.id, ids),
      campusId ? inArray(mapBuildings.campusId, campusConfigCandidates(normalizeCampusId(campusId))) : undefined,
    ));
  if (existing.length !== buildings.length) throw new Error('Check the selected buildings and try again.');

  const summaries = new Map(existing.map((row) => [row.id, row.summary]));
  const updates = buildings.map(({ id, ...data }) =>
    db.update(mapBuildings).set(data).where(eq(mapBuildings.id, id)),
  );
  const createdAt = new Date().toISOString();
  const audit = db.insert(adminAuditLogs).values(buildings.map(({ id, name }) => ({
    actorLogin, action: 'update', entityType: 'map_building', entityId: id,
    summary: `Updated building "${name}"`, createdAt,
  })));
  await db.batch([audit, ...updates]);

  // Only the summary contributes links to the building's ACRE index.
  for (const { id, summary } of buildings) {
    if (summaries.get(id) !== summary) await indexResource(db, 'building:' + id);
  }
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
  await clearAcreState(db, 'building:' + id);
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
  await indexResource(db, 'college:' + compositeId);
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
  await clearAcreState(db, 'college:' + compositeId);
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
  campusId: z.string().trim().regex(slugPattern).optional(),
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
    await indexResource(db, 'park:' + data.id);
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

  const campusId = normalizeCampusId(data.campusId);
  const [maxRow] = await db
    .select({ maxSort: sql<number>`coalesce(max(${mapParks.sortOrder}), -1)` })
    .from(mapParks)
    .where(inArray(mapParks.campusId, campusConfigCandidates(campusId)));
  const sortOrder = (maxRow?.maxSort ?? -1) + 1;
  const [inserted] = await db
    .insert(mapParks)
    .values({
      campusId,
      name: data.name,
      svgPath: data.svgPath,
      centerX: data.centerX,
      centerY: data.centerY,
      sortOrder,
    })
    .returning({ id: mapParks.id });

  const newId = inserted?.id ?? 0;
  await indexResource(db, 'park:' + newId);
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
  await clearAcreState(db, 'park:' + id);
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
  campusId: z.string().trim().regex(slugPattern).optional(),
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
    await indexResource(db, 'gate:' + data.id);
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

  const campusId = normalizeCampusId(data.campusId);
  const [maxRow] = await db
    .select({ maxSort: sql<number>`coalesce(max(${mapGates.sortOrder}), -1)` })
    .from(mapGates)
    .where(inArray(mapGates.campusId, campusConfigCandidates(campusId)));
  const sortOrder = (maxRow?.maxSort ?? -1) + 1;
  const [inserted] = await db
    .insert(mapGates)
    .values({ campusId, name: data.name, x: data.x, y: data.y, kind: data.kind ?? 'gate', sortOrder })
    .returning({ id: mapGates.id });

  const newId = inserted?.id ?? 0;
  await indexResource(db, 'gate:' + newId);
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
  await clearAcreState(db, 'gate:' + id);
  await recordAudit(db, {
    actorLogin,
    action: 'delete',
    entityType: 'map_gate',
    entityId: String(id),
    summary: `Deleted ${existing.kind === 'building-entrance' ? 'building entrance' : 'gate'} "${existing.name}"`,
  });
  await invalidatePublicCaches(runtimeEnv);
}

const mapLabelsSchema = z.array(z.object({
  id: z.string().regex(slugPattern),
  name: z.string().trim().min(1, 'Enter a label name.').max(120),
  style: z.literal('highway').optional(),
  placements: z.array(z.object({
    x: z.number().finite(),
    y: z.number().finite(),
    rotation: z.number().finite(),
    scale: z.number().min(0.25).max(4).optional(),
    campus2: z.boolean().optional(),
  })).min(1),
})).refine((labels) => new Set(labels.map((label) => label.id)).size === labels.length, 'Duplicate label ID.');

export async function updateMapLabels(
  input: unknown,
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
  rawCampusId?: string,
) {
  const labels = mapLabelsSchema.parse(input);
  const campusId = normalizeCampusId(rawCampusId);
  const db = await getDb(runtimeEnv);
  const [existing] = await db
    .select({ id: mapConfig.id })
    .from(mapConfig)
    .where(inArray(mapConfig.id, campusConfigCandidates(campusId)))
    .limit(1);
  if (!existing) throw new Error('Map configuration not found.');
  await db.update(mapConfig).set({ labelsJson: JSON.stringify(labels) }).where(eq(mapConfig.id, existing.id));
  await recordAudit(db, {
    actorLogin,
    action: 'update',
    entityType: 'map_config',
    entityId: existing.id,
    summary: `Updated ${campusId} campus map labels (${labels.length} labels)`,
  });
  await invalidatePublicCaches(runtimeEnv);
}

const mapPathsSchema = z.object({
  campusId: z.string().trim().regex(slugPattern).optional(),
  perimeterPath: svgPathSchema.optional(),
  paths: z.array(svgPathSchema).optional(),
  campus2Paths: z.array(svgPathSchema).optional(),
  waterPaths: z.array(svgPathSchema).optional(),
}).refine((data) => data.perimeterPath || data.paths || data.campus2Paths || data.waterPaths, 'No map paths provided.');

export async function updateMapConfigPaths(
  input: z.input<typeof mapPathsSchema>,
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
) {
  const data = mapPathsSchema.parse(input);
  const campusId = normalizeCampusId(data.campusId);
  const matchCampusIds = campusConfigCandidates(campusId);
  const db = await getDb(runtimeEnv);
  const [existing] = await db
    .select()
    .from(mapConfig)
    .where(inArray(mapConfig.id, matchCampusIds))
    .limit(1);
  if (!existing) throw new Error('Map configuration not found.');

  await db.transaction(async (tx) => {
    if (data.waterPaths || data.perimeterPath) {
      await tx.update(mapConfig)
        .set({
          ...(data.waterPaths ? { waterPathsJson: JSON.stringify(data.waterPaths) } : {}),
          ...(data.perimeterPath ? { perimeterPath: data.perimeterPath } : {}),
        })
        .where(eq(mapConfig.id, existing.id));
    }
    for (const [campus, paths] of [['main', data.paths], ['campus2', data.campus2Paths]] as const) {
      if (!paths) continue;
      const previous = await tx
        .select()
        .from(mapPaths)
        .where(and(inArray(mapPaths.campusId, matchCampusIds), eq(mapPaths.campus, campus)))
        .orderBy(asc(mapPaths.sortOrder));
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
        await tx
          .insert(mapPaths)
          .values({ id, campusId, campus, svgPath: paths[index]!, sortOrder: index })
          .onConflictDoUpdate({ target: mapPaths.id, set: { campusId, svgPath: paths[index]!, sortOrder: index } });
      }
      for (const id of remaining.keys()) await tx.delete(mapPaths).where(eq(mapPaths.id, id));
    }
  });

  await recordAudit(db, {
    actorLogin,
    action: 'update',
    entityType: 'map_config',
    entityId: existing.id,
    summary: `Updated ${campusId} campus paths (${[
      data.paths && `${data.paths.length} walkways`,
      data.campus2Paths && `${data.campus2Paths.length} Campus 2 walkways`,
      data.waterPaths && `${data.waterPaths.length} rivers`,
    ].filter(Boolean).join(', ')})`,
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

  const matches = await db
    .select()
    .from(mapLocations)
    .where(and(eq(mapLocations.buildingId, data.buildingId), inArray(mapLocations.id, [compositeId, data.locationId])))
    .limit(2);
  if (matches.length > 1) throw new Error('Multiple locations match this ID. Resolve the duplicate before editing.');
  const [existing] = matches;
  const recordId = existing?.id ?? compositeId;

  let sortOrder = existing?.sortOrder;
  if (sortOrder === undefined) {
    const [maxRow] = await db
      .select({ maxSort: sql<number>`coalesce(max(${mapLocations.sortOrder}), -1)` })
      .from(mapLocations)
      .where(eq(mapLocations.buildingId, data.buildingId));
    sortOrder = (maxRow?.maxSort ?? -1) + 1;
  }

  const row = {
    id: recordId,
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
  await indexResource(db, 'location:' + recordId);

  await recordAudit(db, {
    actorLogin,
    action: existing ? 'update' : 'create',
    entityType: 'map_location',
    entityId: recordId,
    summary: `${existing ? 'Updated' : 'Added'} location "${data.name}" in ${data.buildingId}`,
  });
  await invalidatePublicCaches(runtimeEnv);
  return recordId;
}

export async function deleteMapLocation(
  buildingId: string,
  locationId: string,
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
) {
  const compositeId = `${buildingId}::${locationId}`;
  const db = await getDb(runtimeEnv);
  const matches = await db.select().from(mapLocations)
    .where(and(eq(mapLocations.buildingId, buildingId), inArray(mapLocations.id, [compositeId, locationId]))).limit(2);
  if (matches.length > 1) throw new Error('Multiple locations match this ID. Resolve the duplicate before deleting.');
  const [existing] = matches;
  if (!existing) throw new Error('Location not found.');

  await db.delete(mapLocations).where(eq(mapLocations.id, existing.id));
  await clearAcreState(db, 'location:' + existing.id);
  await recordAudit(db, {
    actorLogin,
    action: 'delete',
    entityType: 'map_location',
    entityId: existing.id,
    summary: `Deleted location "${existing.name}" from ${buildingId}`,
  });
  await invalidatePublicCaches(runtimeEnv);
}

