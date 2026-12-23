import { and, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { structuredCollection } from '#lib/directory-collections';
import {
  defaultColumns,
  directoryColumnsSchema,
  groupCellSchema,
  type DirectoryCells,
  type DirectoryColumn,
} from '#lib/directory-columns';
import {
  customRecordSchema,
  directoryLinkSchema,
  directorySourceSchema,
  officeRecordSchema,
  programRecordSchema,
  studentOrgRecordSchema,
  type DirectorySource,
} from '#lib/directory-schema';
import { CATEGORY_ICONS, type CategoryIcon } from '../../../../data/categories';
import { invalidatePublicCaches } from '#lib/server/cache-purge';
import { getDb } from '#lib/server/db';
import { directoryCollections, directoryRecords } from '#lib/server/db/schema';
import { ensureDirectoriesSeeded } from '#lib/server/repositories/directories';
import { recordAudit, slugPattern, type AdminRuntimeEnv } from './shared';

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
