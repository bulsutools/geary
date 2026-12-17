import { asc, eq } from 'drizzle-orm';
import { DIRECTORY_SLUGS, directoryCollectionSchema, type DirectoryCollection } from '#lib/directory-schema';
import { getDb, type DbEnv, type GearyDb } from '#lib/server/db';
import { directoryCollections, directoryRecords } from '#lib/server/db/schema';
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

function hydrateDirectory(
  collectionRow: typeof directoryCollections.$inferSelect,
  recordRows: Array<typeof directoryRecords.$inferSelect>,
): DirectoryCollection {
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
  return directoryCollectionSchema.parse(raw);
}

export async function loadAllDirectoriesFromDb(
  runtimeEnv?: DbEnv,
): Promise<DirectoryCollection[]> {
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

    return colRows.map((col) => hydrateDirectory(col, byDir.get(col.slug) ?? []));
  } catch {
    return [...ALL_DIRECTORIES];
  }
}

export async function loadDirectoryBySlugFromDb(
  slug: string,
  runtimeEnv?: DbEnv,
): Promise<DirectoryCollection | undefined> {
  try {
    const db = await getDb(runtimeEnv);
    await ensureDirectoriesSeeded(db);
    const colRows = await db
      .select()
      .from(directoryCollections)
      .where(eq(directoryCollections.slug, slug))
      .limit(1);
    if (!colRows[0]) return undefined;

    const recRows = await db
      .select()
      .from(directoryRecords)
      .where(eq(directoryRecords.directorySlug, slug))
      .orderBy(asc(directoryRecords.sortOrder));

    return hydrateDirectory(colRows[0], recRows);
  } catch {
    return ALL_DIRECTORIES.find((d) => d.slug === slug);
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
