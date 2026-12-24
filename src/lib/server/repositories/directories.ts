import { structuredCollection, type StructuredCollectionSlug } from '#lib/directory-collections';
import { campusMapColumns, loadTypedDirectoryRecords, typedColumns } from '#lib/server/directories/collections';
import { catalogDefaults, defaultColumns, programDirectoryNotes, type DirectoryColumn } from '#lib/directory-columns';
import { asc, eq, sql } from 'drizzle-orm';
import { DIRECTORY_SLUGS, type DirectoryCollection, type DirectorySource } from '#lib/directory-schema';
import { getDb, type DbEnv, type GearyDb } from '#lib/server/db';
import {
  calendarEvents,
  calendarMeta,
  directoryCollections,
  directoryEntities,
  directoryRecords,
  mapBuildings,
  mapColleges,
  mapGates,
  mapLocations,
  mapParks,
} from '#lib/server/db/schema';
import { logServerError } from '#lib/server/log';

function parseJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function ensureDirectoriesSeeded(db: GearyDb): Promise<void> {
  const existing = await db
    .select({ slug: directoryCollections.slug })
    .from(directoryCollections)
    .where(eq(directoryCollections.recordType, 'record'))
    .limit(1);
  if (existing.length > 0) return;

  const { ALL_DIRECTORIES } = await import('../../../content/directories');
  const now = new Date().toISOString();
  await db
    .insert(directoryCollections)
    .values(
      ALL_DIRECTORIES.map((dir) => ({
        slug: dir.slug,
        title: dir.title,
        description: dir.description,
        icon: dir.icon,
        columnsJson: JSON.stringify(catalogDefaults[dir.slug] ?? defaultColumns),
        notes: dir.slug === 'bulsu-programs-ay-2027-2028' ? programDirectoryNotes : null,
        showEntryDetails: dir.slug === 'satellite-campus-offices',
        legacyArticleSlug: dir.legacyArticleSlug ?? null,
        updatedDate: dir.updatedDate.toISOString().slice(0, 10),
        verifiedBy: dir.verifiedBy ?? null,
        sourcesJson: JSON.stringify(dir.sources),
      })),
    )
    .onConflictDoNothing();

  const recordRows = ALL_DIRECTORIES.flatMap((dir) =>
    dir.records.map((rec, i) => ({
      id: `${dir.slug}:${rec.id}`,
      directorySlug: dir.slug,
      sortOrder: i,
      dataJson: JSON.stringify(rec),
      updatedAt: now,
    })),
  );

  for (let i = 0; i < recordRows.length; i += 50) {
    await db
      .insert(directoryRecords)
      .values(recordRows.slice(i, i + 50))
      .onConflictDoNothing();
  }
}

export type DirectoryWithLayout = DirectoryCollection & {
  columns: DirectoryColumn[];
  notes: string;
  showEntryDetails: boolean;
  recordIdentities?: Record<string, string>;
};

export type DirectorySummary = {
  slug: string;
  title: string;
  description: string;
  icon: string;
  recordCount: number;
  updatedDate: Date;
};

function defaultLayout(directory: DirectoryCollection): DirectoryWithLayout {
  return {
    ...directory,
    columns: catalogDefaults[directory.slug] ?? defaultColumns,
    notes: directory.slug === 'bulsu-programs-ay-2027-2028' ? programDirectoryNotes : '',
    showEntryDetails: directory.slug === 'satellite-campus-offices',
  };
}

/**
 * Hydrate a trusted directory collection from DB rows without runtime Zod validation.
 * Zod validation remains enforced on write/admin paths.
 */
function hydrateDirectory(
  collectionRow: typeof directoryCollections.$inferSelect,
  recordRows: Array<typeof directoryRecords.$inferSelect>,
): DirectoryWithLayout {
  const isKnown = (DIRECTORY_SLUGS as readonly string[]).includes(collectionRow.slug);
  const parsedRecords = recordRows
    .map((r) => parseJson<Record<string, unknown> | null>(r.dataJson, null))
    .filter((rec): rec is Record<string, unknown> => rec !== null);

  const raw = {
    ...(isKnown ? {} : { isCustom: true }),
    slug: collectionRow.slug,
    title: collectionRow.title,
    description: collectionRow.description,
    icon: collectionRow.icon,
    ...(collectionRow.legacyArticleSlug ? { legacyArticleSlug: collectionRow.legacyArticleSlug } : {}),
    updatedDate: new Date(collectionRow.updatedDate),
    ...(collectionRow.verifiedBy ? { verifiedBy: collectionRow.verifiedBy } : {}),
    sources: parseJson(collectionRow.sourcesJson, []),
    records: parsedRecords,
  } as unknown as DirectoryCollection;

  const directory = defaultLayout(raw);
  const parsedColumns = parseJson<unknown>(collectionRow.columnsJson, null);
  const columns =
    Array.isArray(parsedColumns) && parsedColumns.length > 0
      ? (parsedColumns as DirectoryColumn[])
      : directory.columns;

  return {
    ...directory,
    columns,
    notes: collectionRow.columnsJson !== null ? (collectionRow.notes ?? '') : directory.notes,
    showEntryDetails: collectionRow.showEntryDetails ?? directory.showEntryDetails,
  };
}

export async function loadDirectorySummariesFromDb(
  runtimeEnv?: DbEnv,
  existingDb?: GearyDb,
): Promise<DirectorySummary[]> {
  try {
    const db = existingDb ?? (await getDb(runtimeEnv));
    const [colRows, recCounts, eventCount, bldgCount, locCount, colCount, parkCount, gateCount] =
      await Promise.all([
        db
          .select({
            slug: directoryCollections.slug,
            title: directoryCollections.title,
            description: directoryCollections.description,
            icon: directoryCollections.icon,
            updatedDate: directoryCollections.updatedDate,
          })
          .from(directoryCollections)
          .orderBy(asc(directoryCollections.title)),
        db
          .select({
            directorySlug: directoryRecords.directorySlug,
            count: sql<number>`count(*)`,
          })
          .from(directoryRecords)
          .groupBy(directoryRecords.directorySlug),
        db
          .select({ count: sql<number>`count(*)` })
          .from(calendarEvents)
          .where(eq(calendarEvents.lifecycle, 'active')),
        db
          .select({ count: sql<number>`count(*)` })
          .from(mapBuildings)
          .where(eq(mapBuildings.interactive, true)),
        db
          .select({ count: sql<number>`count(*)` })
          .from(mapLocations)
          .innerJoin(mapBuildings, eq(mapLocations.buildingId, mapBuildings.id))
          .where(eq(mapBuildings.interactive, true)),
        db
          .select({ count: sql<number>`count(*)` })
          .from(mapColleges)
          .innerJoin(mapBuildings, eq(mapColleges.buildingId, mapBuildings.id))
          .where(eq(mapBuildings.interactive, true)),
        db.select({ count: sql<number>`count(*)` }).from(mapParks),
        db
          .select({ count: sql<number>`count(*)` })
          .from(mapGates)
          .where(sql`${mapGates.kind} != 'building-entrance'`),
      ]);

    const countBySlug = new Map<string, number>();
    for (const row of recCounts) {
      countBySlug.set(row.directorySlug, Number(row.count));
    }
    countBySlug.set('academic-calendar-ay-2026-2027', Number(eventCount[0]?.count ?? 0));
    countBySlug.set(
      'campus-map-directory',
      Number(bldgCount[0]?.count ?? 0) +
        Number(locCount[0]?.count ?? 0) +
        Number(colCount[0]?.count ?? 0) +
        Number(parkCount[0]?.count ?? 0) +
        Number(gateCount[0]?.count ?? 0),
    );

    return colRows.map((col) => ({
      slug: col.slug,
      title: col.title,
      description: col.description,
      icon: col.icon,
      recordCount: countBySlug.get(col.slug) ?? 0,
      updatedDate: new Date(col.updatedDate),
    }));
  } catch (err) {
    logServerError(err, { scope: 'directories.loadSummaries' });
    throw err;
  }
}

export async function loadDirectorySitemapEntries(
  runtimeEnv?: DbEnv,
  existingDb?: GearyDb,
): Promise<Array<{ slug: string; updatedDate: string }>> {
  const db = existingDb ?? (await getDb(runtimeEnv));
  return db
    .select({ slug: directoryCollections.slug, updatedDate: directoryCollections.updatedDate })
    .from(directoryCollections)
    .orderBy(asc(directoryCollections.slug));
}

export async function loadAllDirectoriesFromDb(
  runtimeEnv?: DbEnv,
  includeInactive = false,
  existingDb?: GearyDb,
): Promise<DirectoryWithLayout[]> {
  try {
    const db = existingDb ?? (await getDb(runtimeEnv));
    const [colRows, recRows] = await Promise.all([
      db.select().from(directoryCollections).orderBy(asc(directoryCollections.title)),
      db.select().from(directoryRecords).orderBy(asc(directoryRecords.sortOrder)),
    ]);

    const byDir = new Map<string, Array<typeof directoryRecords.$inferSelect>>();
    for (const rec of recRows) {
      const list = byDir.get(rec.directorySlug) ?? [];
      list.push(rec);
      byDir.set(rec.directorySlug, list);
    }

    return Promise.all(
      colRows.map(async (col) => {
        const definition = structuredCollection(col.slug);
        if (!definition) return hydrateDirectory(col, byDir.get(col.slug) ?? []);
        return hydrateTypedDirectory(
          col,
          await loadTypedDirectoryRecords(col.slug as StructuredCollectionSlug, runtimeEnv, includeInactive),
          runtimeEnv,
          db,
        );
      }),
    );
  } catch (err) {
    logServerError(err, { scope: 'directories.loadAll' });
    throw err;
  }
}

export async function loadDirectoryBySlugFromDb(
  slug: string,
  runtimeEnv?: DbEnv,
  includeInactive = false,
  existingDb?: GearyDb,
): Promise<DirectoryWithLayout | undefined> {
  try {
    const db = existingDb ?? (await getDb(runtimeEnv));
    const colRows = await db
      .select()
      .from(directoryCollections)
      .where(eq(directoryCollections.slug, slug))
      .limit(1);
    if (!colRows[0]) return undefined;

    if (structuredCollection(slug)) {
      return hydrateTypedDirectory(
        colRows[0],
        await loadTypedDirectoryRecords(slug as StructuredCollectionSlug, runtimeEnv, includeInactive),
        runtimeEnv,
        db,
      );
    }
    const recRows = await db
      .select()
      .from(directoryRecords)
      .where(eq(directoryRecords.directorySlug, slug))
      .orderBy(asc(directoryRecords.sortOrder));

    return hydrateDirectory(colRows[0], recRows);
  } catch (err) {
    logServerError(err, { scope: 'directories.loadBySlug', detail: { slug } });
    throw err;
  }
}

export async function loadLegacyArticleToDirectorySlug(
  legacySlug: string,
  runtimeEnv?: DbEnv,
  existingDb?: GearyDb,
): Promise<string | undefined> {
  try {
    const db = existingDb ?? (await getDb(runtimeEnv));
    const rows = await db
      .select({ slug: directoryCollections.slug })
      .from(directoryCollections)
      .where(eq(directoryCollections.legacyArticleSlug, legacySlug))
      .limit(1);
    return rows[0]?.slug;
  } catch (err) {
    logServerError(err, { scope: 'directories.legacyLookup', detail: { legacySlug } });
    return undefined;
  }
}

async function hydrateTypedDirectory(
  collection: typeof directoryCollections.$inferSelect,
  records: Awaited<ReturnType<typeof loadTypedDirectoryRecords>>,
  env?: DbEnv,
  existingDb?: GearyDb,
): Promise<DirectoryWithLayout> {
  const db = existingDb ?? (await getDb(env));
  const isCalendar = collection.slug === 'academic-calendar-ay-2026-2027';
  const [entities, metaRows] = await Promise.all([
    db
      .select()
      .from(directoryEntities)
      .where(eq(directoryEntities.collectionSlug, collection.slug)),
    isCalendar
      ? db.select({ sourceLabel: calendarMeta.sourceLabel, sourceUrl: calendarMeta.sourceUrl }).from(calendarMeta).limit(1)
      : [],
  ]);
  // The calendar directory mirrors the calendar's configured source instead of its own stored sources.
  let sources: DirectorySource[] = parseJson(collection.sourcesJson, []);
  if (isCalendar) {
    const label = metaRows[0]?.sourceLabel.trim() ?? '';
    const url = metaRows[0]?.sourceUrl.trim() ?? '';
    sources = label ? [{ label, ...(url ? { url } : {}) }] : [];
  }
  const recordIdentities = Object.fromEntries(
    entities.map((entity) => [
      ['park', 'gate', 'walkway'].includes(entity.kind) ? entity.kind + ':' + entity.recordId : entity.recordId,
      entity.id,
    ]),
  );
  return {
    isCustom: true,
    slug: collection.slug,
    title: collection.title,
    description: collection.description,
    icon: collection.icon,
    updatedDate: new Date(collection.updatedDate),
    sources,
    verifiedBy: collection.verifiedBy ?? undefined,
    recordIdentities,
    records,
    columns: collection.slug === 'campus-map-directory' ? campusMapColumns : typedColumns,
    notes: collection.notes ?? '',
    showEntryDetails: true,
  };
}
