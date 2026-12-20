import { issuingOfficeId, MAIN, mapProcedures, OFFICES, officeDestinations, REGISTRAR } from './relationship-pilots';
import { managedOfficeActions, managedMapActions } from './public-relationships';
import { and, eq, inArray, notExists } from 'drizzle-orm';
import { articles, directoryCollections, documents } from '#lib/server/db/schema';
import { getDb, type DbEnv } from '#lib/server/db';
import { loadDirectoryBySlugFromDb } from '#lib/server/repositories/directories';
import { loadAllDocumentsFromDb } from '#lib/server/repositories/documents';
import { loadMapDataset } from '#lib/server/repositories/map';
import { directoryRecordHref, resolveMapHref, type MapDestination, type ResourceAction } from '#lib/resource-links';
import type { DocumentIssuingOffice } from '#lib/document-schema';

export async function existingGuideSlugs(slugs: readonly string[], env?: DbEnv): Promise<Set<string>> {
  if (!slugs.length) return new Set();
  try {
    const db = await getDb(env);
    const migratedDocument = db.select({ slug: documents.slug }).from(documents)
      .where(eq(documents.legacyArticleSlug, articles.slug));
    const migratedDirectory = db.select({ slug: directoryCollections.slug }).from(directoryCollections)
      .where(eq(directoryCollections.legacyArticleSlug, articles.slug));
    const rows = await db.select({ slug: articles.slug }).from(articles).where(and(
      inArray(articles.slug, [...new Set(slugs)]), notExists(migratedDocument), notExists(migratedDirectory),
    ));
    return new Set(rows.map((row) => row.slug));
  } catch {
    return new Set();
  }
}

async function officeRecords(env?: DbEnv) {
  const directory = await loadDirectoryBySlugFromDb(OFFICES, env);
  return directory && !('isCustom' in directory) && directory.slug === OFFICES ? directory.records : [];
}

export function matchesIssuingOffice(office: DocumentIssuingOffice | undefined, record: { id: string; campus: string }): boolean {
  return !!office && !!record.campus && issuingOfficeId(office) === record.id
    && (office.campus === record.campus || (
      record.id === REGISTRAR && record.campus === MAIN && office.campus === 'Main Campus (with loss report at OSAS)'
    ));
}

function issuedDocumentActions(
  docs: Awaited<ReturnType<typeof loadAllDocumentsFromDb>>,
  office: { id: string; campus: string },
): ResourceAction[] {
  return docs
    .filter((doc) => matchesIssuingOffice(doc.issuingOffice, office))
    .map((doc) => ({ href: `/documents/${doc.slug}`, label: doc.name, destination: 'document' }));
}

export async function issuingOfficeAction(office: DocumentIssuingOffice | undefined, env?: DbEnv): Promise<ResourceAction | undefined> {
  const id = issuingOfficeId(office);
  if (!id || !office?.campus) return;
  const records = await officeRecords(env).catch(() => []);
  const record = records.find((item) => matchesIssuingOffice(office, item));
  if (record) return { href: directoryRecordHref(OFFICES, record.id), label: 'View office details', destination: 'directory' };
}

export async function officeDirectoryActions(records: Awaited<ReturnType<typeof officeRecords>>, env?: DbEnv): Promise<Record<string, ResourceAction[]>> {
  const managed = await managedOfficeActions(records.map(({ id }) => id), env).catch(() => ({}));
  if (managed) return managed;
  const [map, docs] = await Promise.all([
    loadMapDataset(env).catch(() => undefined),
    loadAllDocumentsFromDb(env).catch(() => []),
  ]);
  const result: Record<string, ResourceAction[]> = {};
  for (const record of records) {
    const actions: ResourceAction[] = [];
    const target = officeDestinations[record.id];
    const href = record.campus === MAIN && target && map && resolveMapHref(map.buildings, target);
    if (href) actions.push({ href, label: 'View on campus map', destination: 'map' });
    actions.push(...issuedDocumentActions(docs, record));
    if (actions.length) result[record.id] = actions;
  }
  return result;
}

export async function mapResourceActions(env?: DbEnv) {
  const map = await loadMapDataset(env).catch(() => undefined);
  if (map) {
    const ids = map.buildings.flatMap((building) => [building.id, ...building.locations.map((location) => `${building.id}::${location.id}`)]);
    const managed = await managedMapActions(ids, env).catch(() => ({}));
    if (managed) return managed;
  }
  const [records, guides, docs] = await Promise.all([
    officeRecords(env).catch(() => []),
    existingGuideSlugs(mapProcedures.map((item) => item.slug), env),
    loadAllDocumentsFromDb(env).catch(() => []),
  ]);
  const result: Record<string, ResourceAction[]> = {};
  function add(target: MapDestination, action: ResourceAction) {
    const key = target.location ? `${target.building}/${target.location}` : target.building;
    (result[key] ??= []).push(action);
  }
  for (const record of records) {
    const target = officeDestinations[record.id];
    if (target && record.campus === MAIN) {
      add(target, { href: directoryRecordHref(OFFICES, record.id), label: 'View office details', destination: 'directory' });
    }
  }
  for (const item of mapProcedures) {
    if (guides.has(item.slug)) {
      add(item, { href: `/guides/${item.slug}${item.section ? `#${item.section}` : ''}`, label: item.label, destination: 'guide' });
    }
  }
  for (const action of issuedDocumentActions(docs, { id: REGISTRAR, campus: MAIN })) {
    add(officeDestinations[REGISTRAR]!, action);
  }
  return result;
}
