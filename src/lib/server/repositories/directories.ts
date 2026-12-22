import { structuredCollection, type StructuredCollectionSlug } from '#lib/directory-collections';
import { loadTypedDirectoryRecords, typedColumns } from '#lib/server/directories/collections';
import { catalogDefaults, defaultColumns, directoryColumnsSchema, programDirectoryNotes, type DirectoryColumn } from '#lib/directory-columns';
import { asc, eq } from 'drizzle-orm';
import { DIRECTORY_SLUGS, directoryCollectionSchema, type DirectoryCollection } from '#lib/directory-schema';
import { getDb, type DbEnv, type GearyDb } from '#lib/server/db';
import { directoryCollections, directoryRecords, directoryEntities } from '#lib/server/db/schema';
import { ALL_DIRECTORIES } from '../../../content/directories';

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

export type DirectoryWithLayout = DirectoryCollection & { columns: DirectoryColumn[]; notes: string; showEntryDetails: boolean; recordIdentities?: Record<string, string> };

function defaultLayout(directory: DirectoryCollection): DirectoryWithLayout {
  return { ...directory, columns: catalogDefaults[directory.slug] ?? defaultColumns,
    notes: directory.slug === 'bulsu-programs-ay-2027-2028' ? programDirectoryNotes : '',
    showEntryDetails: directory.slug === 'satellite-campus-offices' };
}

function hydrateDirectory(
  collectionRow: typeof directoryCollections.$inferSelect,
  recordRows: Array<typeof directoryRecords.$inferSelect>,
): DirectoryWithLayout {
  const isKnown = (DIRECTORY_SLUGS as readonly string[]).includes(collectionRow.slug);
  const raw = {
    ...(isKnown ? {} : { isCustom: true }),
    slug: collectionRow.slug,
    title: collectionRow.title,
    description: collectionRow.description,
    icon: collectionRow.icon,
    ...(collectionRow.legacyArticleSlug ? { legacyArticleSlug: collectionRow.legacyArticleSlug } : {}),
    updatedDate: collectionRow.updatedDate,
    ...(collectionRow.verifiedBy ? { verifiedBy: collectionRow.verifiedBy } : {}),
    sources: parseJson(collectionRow.sourcesJson, []),
    records: recordRows.map((r) => parseJson(r.dataJson, {})),
  };
  const directory = defaultLayout(directoryCollectionSchema.parse(raw));
  const columns = directoryColumnsSchema.safeParse(parseJson(collectionRow.columnsJson, null));
  return { ...directory, columns: columns.success ? columns.data : directory.columns,
    notes: collectionRow.columnsJson !== null ? collectionRow.notes ?? '' : directory.notes,
    showEntryDetails: collectionRow.showEntryDetails ?? directory.showEntryDetails };

}

export async function loadAllDirectoriesFromDb(
  runtimeEnv?: DbEnv,
  includeInactive = false,
): Promise<DirectoryWithLayout[]> {
  try {
    const db = await getDb(runtimeEnv);
    await ensureDirectoriesSeeded(db);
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

    return Promise.all(colRows.map(async (col) => {
      const definition = structuredCollection(col.slug);
      if (!definition) return hydrateDirectory(col, byDir.get(col.slug) ?? []);
      return hydrateTypedDirectory(col, await loadTypedDirectoryRecords(col.slug as StructuredCollectionSlug, runtimeEnv, includeInactive), runtimeEnv);
    }));
  } catch {
    return ALL_DIRECTORIES.map(defaultLayout);
  }
}

export async function loadDirectoryBySlugFromDb(
  slug: string,
  runtimeEnv?: DbEnv,
  includeInactive = false,
): Promise<DirectoryWithLayout | undefined> {
  try {
    const db = await getDb(runtimeEnv);
    await ensureDirectoriesSeeded(db);
    const colRows = await db
      .select()
      .from(directoryCollections)
      .where(eq(directoryCollections.slug, slug))
      .limit(1);
    if (!colRows[0]) return undefined;

    if (structuredCollection(slug)) {
      return hydrateTypedDirectory(colRows[0], await loadTypedDirectoryRecords(slug as StructuredCollectionSlug, runtimeEnv, includeInactive), runtimeEnv);
    }
    const recRows = await db
      .select()
      .from(directoryRecords)
      .where(eq(directoryRecords.directorySlug, slug))
      .orderBy(asc(directoryRecords.sortOrder));

    return hydrateDirectory(colRows[0], recRows);
  } catch {
    const fallback = ALL_DIRECTORIES.find((d) => d.slug === slug);
    return fallback && defaultLayout(fallback);
  }
}

export async function loadLegacyArticleToDirectorySlug(
  legacySlug: string,
  runtimeEnv?: DbEnv,
): Promise<string | undefined> {
  try {
    const db = await getDb(runtimeEnv);
    await ensureDirectoriesSeeded(db);
    const rows = await db
      .select({ slug: directoryCollections.slug })
      .from(directoryCollections)
      .where(eq(directoryCollections.legacyArticleSlug, legacySlug))
      .limit(1);
    return rows[0]?.slug;
  } catch {
    return ALL_DIRECTORIES.find((d) => d.legacyArticleSlug === legacySlug)?.slug;
  }
}

async function hydrateTypedDirectory(
  collection: typeof directoryCollections.$inferSelect,
  records: Awaited<ReturnType<typeof loadTypedDirectoryRecords>>,
  env?: DbEnv,
): Promise<DirectoryWithLayout> {
  const entities = await (await getDb(env)).select().from(directoryEntities).where(eq(directoryEntities.collectionSlug, collection.slug));
  const recordIdentities = Object.fromEntries(entities.map((entity) => [
    ['park', 'gate', 'walkway'].includes(entity.kind) ? entity.kind + ':' + entity.recordId : entity.recordId,
    entity.id,
  ]));
  return {
    isCustom: true, slug: collection.slug, title: collection.title, description: collection.description,
    icon: collection.icon, updatedDate: new Date(collection.updatedDate),
    sources: parseJson(collection.sourcesJson, []), verifiedBy: collection.verifiedBy ?? undefined,
    recordIdentities, records, columns: typedColumns, notes: collection.notes ?? '', showEntryDetails: true,
  };
}
