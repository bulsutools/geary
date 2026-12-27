import { and, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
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
import { isRetiredStandaloneDirectorySlug, renamedDirectorySlug } from '#lib/directory-collections';
import { invalidatePublicCaches } from '#lib/server/cache-purge';
import { getDb } from '#lib/server/db';
import { directoryCollections, directoryRecords } from '#lib/server/db/schema';
import { indexResource, clearAcreState } from '#lib/server/directories/acre';
import { ensureDirectoriesSeeded } from '#lib/server/repositories/directories';
import { recordAudit, slugPattern, type AdminRuntimeEnv } from './shared';

const UUID_COLUMN_KEY_RE = /^column-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Convert newly added admin UUID column keys (`column-<uuid>`) into clean kebab-case
 * keys derived from the column label while keeping already-saved keys intact.
 */
function normalizeNewColumnKeys(
  columns: DirectoryColumn[],
  existingKeys: ReadonlySet<string> = new Set(),
): DirectoryColumn[] {
  const used = new Set<string>(['id', 'name', 'subtitle', 'aliases']);
  for (const col of columns) {
    if (!UUID_COLUMN_KEY_RE.test(col.key) || existingKeys.has(col.key)) {
      used.add(col.key);
    }
  }
  return columns.map((col) => {
    if (!UUID_COLUMN_KEY_RE.test(col.key) || existingKeys.has(col.key)) return col;
    const base =
      col.label
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || col.key;
    let candidate = base;
    let suffix = 2;
    while (used.has(candidate)) {
      candidate = `${base}-${suffix++}`;
    }
    used.add(candidate);
    return { ...col, key: candidate };
  });
}

export async function createDirectoryCollection(
  input: {
    slug: string;
    title: string;
    description: string;
    icon: CategoryIcon;
    sources: DirectorySource[];
    columns?: DirectoryColumn[];
    notes?: string;
    showEntryDetails?: boolean;
    updatedDate?: string;
  },
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
) {
  const slug = input.slug.trim();
  const title = input.title.trim();
  const description = input.description.trim();
  if (!slugPattern.test(slug)) {
    throw new Error('Slug must use lowercase letters, numbers, and hyphens only.');
  }
  if (slug === 'new' || slug === 'university-documents' || isRetiredStandaloneDirectorySlug(slug) || renamedDirectorySlug(slug)) {
    throw new Error('This slug is reserved. Choose a different URL slug.');
  }
  if (!title || !description) {
    throw new Error('Title and description are required.');
  }
  const sources = z.array(directorySourceSchema).parse(input.sources);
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
      columnsJson: JSON.stringify(normalizeNewColumnKeys(directoryColumnsSchema.parse(input.columns ?? defaultColumns))),
      notes: z.string().trim().max(6000).parse(input.notes ?? '') || null,
      showEntryDetails: input.showEntryDetails ?? false,
      updatedDate: input.updatedDate && /^\d{4}-\d{2}-\d{2}$/.test(input.updatedDate) ? input.updatedDate : today,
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
    const sources = z.array(directorySourceSchema).parse(input.sources);
    Object.assign(changes, {
      title,
      description,
      updatedDate: /^\d{4}-\d{2}-\d{2}$/.test(input.updatedDate.trim()) ? input.updatedDate.trim() : new Date().toISOString().slice(0, 10),
      sourcesJson: JSON.stringify(sources),
      ...(input.icon !== undefined ? { icon: input.icon.trim() || 'organizations' } : {}),
      ...(input.notes !== undefined ? { notes: z.string().trim().max(6000).parse(input.notes) || null } : {}),
      ...(input.showEntryDetails !== undefined ? { showEntryDetails: input.showEntryDetails } : {}),
    });
  }
  const db = await getDb(runtimeEnv);
  await ensureDirectoriesSeeded(db);
  if (input.columns !== undefined) {
    const parsedColumns = directoryColumnsSchema.parse(input.columns);
    const [existing] = await db
      .select({ columnsJson: directoryCollections.columnsJson })
      .from(directoryCollections)
      .where(eq(directoryCollections.slug, input.slug))
      .limit(1);
    const existingKeys = new Set<string>();
    if (existing?.columnsJson) {
      try {
        for (const col of JSON.parse(existing.columnsJson) as Array<{ key?: string }>) {
          if (col?.key) existingKeys.add(col.key);
        }
      } catch {
        // Ignore malformed legacy JSON; normalization still preserves valid keys.
      }
    }
    changes.columnsJson = JSON.stringify(normalizeNewColumnKeys(parsedColumns, existingKeys));
  }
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
    await indexResource(tx, 'record:' + compositeId);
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
  await clearAcreState(db, 'record:' + compositeId);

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
