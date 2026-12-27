import { catalogDefaults, defaultColumns, programDirectoryNotes, type DirectoryColumn } from '#lib/directory-columns';
import { asc, eq, sql } from 'drizzle-orm';
import { DIRECTORY_SLUGS, type DirectoryCollection } from '#lib/directory-schema';
import { getDb, type DbEnv, type GearyDb } from '#lib/server/db';
import {
  directoryCollections,
  directoryRecords,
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
};

export type DirectorySummary = {
  slug: string;
  title: string;
  description: string;
  icon: string;
  recordCount: number;
  updatedDate: Date;
};

export type DirectoryApiMeta = {
  slug: string;
  title: string;
  description: string;
  icon: string;
  columns: DirectoryColumn[];
  sources: Array<{ label: string; url?: string }>;
  recordCount: number;
  updatedDate: Date;
  apiExposed?: boolean;
};

/**
 * Lightweight directory metadata + grouped active record counts for GET /api/v1/directories.
 * Avoids reading and JSON-parsing every directory_records row when listing the catalog.
 */
export async function loadDirectoryApiMetaFromDb(
  runtimeEnv?: DbEnv,
  existingDb?: GearyDb,
): Promise<DirectoryApiMeta[]> {
  try {
    const db = existingDb ?? (await getDb(runtimeEnv));
    const [colRows, recCounts] = await Promise.all([
      db
        .select({
          slug: directoryCollections.slug,
          title: directoryCollections.title,
          description: directoryCollections.description,
          icon: directoryCollections.icon,
          columnsJson: directoryCollections.columnsJson,
          sourcesJson: directoryCollections.sourcesJson,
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
        .where(sql`coalesce(json_extract(${directoryRecords.dataJson}, '$.status'), 'active') != 'inactive'`)
        .groupBy(directoryRecords.directorySlug),
    ]);

    const countBySlug = new Map<string, number>();
    for (const row of recCounts) {
      countBySlug.set(row.directorySlug, Number(row.count));
    }

    return colRows.map((col) => {
      const parsedCols = parseJson<unknown>(col.columnsJson, null);
      const columns =
        Array.isArray(parsedCols) && parsedCols.length > 0
          ? (parsedCols as DirectoryColumn[])
          : (catalogDefaults[col.slug] ?? defaultColumns);
      return {
        slug: col.slug,
        title: col.title,
        description: col.description,
        icon: col.icon,
        columns,
        sources: parseJson<Array<{ label: string; url?: string }>>(col.sourcesJson, []),
        recordCount: countBySlug.get(col.slug) ?? 0,
        updatedDate: new Date(col.updatedDate),
      };
    });
  } catch (err) {
    logServerError(err, { scope: 'directories.loadApiMeta' });
    throw err;
  }
}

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
    const [colRows, recCounts] = await Promise.all([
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
    ]);

    const countBySlug = new Map<string, number>();
    for (const row of recCounts) {
      countBySlug.set(row.directorySlug, Number(row.count));
    }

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

    void includeInactive;
    return colRows.map((col) => hydrateDirectory(col, byDir.get(col.slug) ?? []));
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

    void includeInactive;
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
