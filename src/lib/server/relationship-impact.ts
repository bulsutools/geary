import { isSafeHref } from '#lib/server/markdown';
import { and, eq } from 'drizzle-orm';
import { marked } from 'marked';
import { parseFragment, type DefaultTreeAdapterTypes as Tree } from 'parse5';
import type { Domain, IntegrationResource, ResourceRef } from '#lib/cross-feature';
import { relationshipEditor, relationshipKinds, type RelationshipKind } from '#lib/cross-feature';
import { parseEventDateSpans } from '#lib/calendar';
import type { CalendarEvent } from '#lib/calendar-types';
import { calendarEvents, calendarMeta, articles, directoryCollections, directoryRecords, documents, mapLocations, crossFeatureRelationships } from '#lib/server/db/schema';
import { readResources, resourceKey, type ReadDb } from './relationship-catalog';
import { ownerRef, readRelationships, relationshipIssue, targetRef, type WriteDb } from './managed-relationships';

export function htmlLinks(html: string): string[] {
  const hrefs: string[] = [];
  function visit(node: Tree.Node) {
    if ('tagName' in node && node.tagName === 'a') {
      const href = node.attrs.find((attr) => attr.name === 'href')?.value;
      if (href) hrefs.push(href);
    }
    if ('childNodes' in node) node.childNodes.forEach(visit);
  }
  visit(parseFragment(html));
  return hrefs;
}

export function jsonLinks(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(jsonLinks);
  if (!value || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([key, item]) => {
    if ((key === 'href' || key === 'url' || key.endsWith('Href') || key.endsWith('Url')) && typeof item === 'string') return [item];
    return jsonLinks(item);
  });
}

export function markdownLinks(value: string | null | undefined) {
  return value ? htmlLinks(marked.parse(value, { async: false })) : [];
}

export function contextualTarget(href: string, origin = 'https://geary.bulsu.tools') {
  if (!href.startsWith('/') && !/^https?:/i.test(href)) return;
  let url: URL;
  try { url = new URL(href, origin); } catch { return; }
  if (![new URL(origin).origin, 'https://geary.bulsu.tools'].includes(url.origin) || !/^https?:$/.test(url.protocol)) return;
  const page = /^\/(guides|articles|documents|directories)\/([a-z0-9-]+)\/?$/.exec(url.pathname);
  if (page) {
    let section = '';
    try { section = decodeURIComponent(url.hash.slice(1)); } catch { section = url.hash.slice(1); }
    const domain: Domain = page[1] === 'documents' ? 'document' : page[1] === 'directories' ? 'directory' : 'guide';
    const record = url.searchParams.get('record');
    return { domain, id: domain === 'directory' && record ? `${page[2]}:${record}` : page[2]!, section, legacy: page[1] === 'articles' };
  }
  const building = url.searchParams.get('building');
  const location = url.searchParams.get('location');
  if (url.pathname === '/map' && building) {
    return { domain: 'map' as const, id: location ? `${building}::${location}` : building, section: '', legacy: false };
  }
  const event = url.searchParams.get('event');
  if (url.pathname === '/calendar' && event) return { domain: 'calendar' as const, id: event, section: '', legacy: false };
}

export function documentContextLinks(doc: Pick<typeof documents.$inferSelect,
  'resourcesJson' | 'issuingOfficeJson' | 'stepsJson' | 'sourcesJson' | 'faqsJson' | 'additionalNotesMarkdown'>) {
  const fields = [doc.resourcesJson, doc.issuingOfficeJson, doc.stepsJson, doc.sourcesJson];
  const faqs = JSON.parse(doc.faqsJson) as { answer: string }[];
  return [
    ...fields.flatMap((field) => jsonLinks(JSON.parse(field ?? 'null'))),
    ...faqs.flatMap((faq) => markdownLinks(faq.answer)),
    ...markdownLinks(doc.additionalNotesMarkdown),
  ];
}

type Reference = {
  mechanism: 'Structured' | 'Contextual' | 'Legacy metadata';
  owner: ResourceRef; target: ResourceRef; kind: string; status: string; issue: string;
  href?: string; section?: string;
};

async function readContextual(db: ReadDb, resources: Map<string, IntegrationResource>, origin?: string) {
  const [guides, docs, dirs, records, locations] = await Promise.all([
    db.select({ slug: articles.slug, html: articles.html, sourceUrl: articles.sourceUrl, sources: articles.sourcesJson }).from(articles),
    db.select().from(documents),
    db.select().from(directoryCollections),
    db.select().from(directoryRecords),
    db.select({ id: mapLocations.id, articleSlug: mapLocations.articleSlug }).from(mapLocations),
  ]);
  const aliases = new Map<string, ResourceRef>();
  for (const doc of docs) if (doc.legacyArticleSlug) aliases.set(doc.legacyArticleSlug, { domain: 'document', id: doc.slug });
  for (const dir of dirs) if (dir.legacyArticleSlug) aliases.set(dir.legacyArticleSlug, { domain: 'directory', id: dir.slug });
  const entries: Reference[] = [];
  function add(owner: ResourceRef, hrefs: string[]) {
    for (const href of new Set(hrefs)) {
      const ref = contextualTarget(href, origin);
      if (!ref) continue;
      const alias = ref.domain === 'guide' ? aliases.get(ref.id) : undefined;
      const target = alias ?? { domain: ref.domain, id: ref.id };
      if (target.domain === owner.domain) continue;
      const item = resources.get(resourceKey(target));
      const issue = !item ? 'Missing resource' : !item.available ? 'Unavailable resource'
        : item.domain === 'guide' && ref.section && !item.sections.includes(ref.section) ? 'Missing guide section' : '';
      entries.push({
        mechanism: 'Contextual', owner, target, kind: 'Internal link', href, section: ref.section,
        status: issue ? (issue === 'Unavailable resource' ? 'Unavailable' : 'Broken') : alias || ref.legacy ? 'Legacy' : 'Valid',
        issue: issue || (alias || ref.legacy ? 'Update to the canonical destination' : ''),
      });
    }
  }
  for (const guide of guides) {
    if (!resources.get('guide:' + guide.slug)?.available) continue;
    add({ domain: 'guide', id: guide.slug }, [
      ...htmlLinks(guide.html), ...jsonLinks(JSON.parse(guide.sources ?? '[]')), ...(guide.sourceUrl ? [guide.sourceUrl] : []),
    ]);
  }
  for (const doc of docs) {
    add({ domain: 'document', id: doc.slug }, documentContextLinks(doc));
  }
  for (const dir of dirs) add({ domain: 'directory', id: dir.slug }, jsonLinks(JSON.parse(dir.sourcesJson)));
  for (const rec of records) add({ domain: 'directory', id: rec.id }, jsonLinks(JSON.parse(rec.dataJson)));
  for (const location of locations) {
    if (!location.articleSlug) continue;
    const href = '/articles/' + location.articleSlug;
    const count = entries.length;
    add({ domain: 'map', id: location.id }, [href]);
    if (entries.length > count) {
      entries[count]!.mechanism = 'Legacy metadata';
      entries[count]!.kind = 'Legacy map guide pointer';
    }
  }
  return entries;
}

export async function inspectRelationships(db: ReadDb, origin?: string) {
  const [resources, structured, events, [meta]] = await Promise.all([
    readResources(db), readRelationships(db), db.select().from(calendarEvents), db.select().from(calendarMeta).limit(1),
  ]);
  const dates = new Map(events.map((event) => [event.id, event as CalendarEvent]));
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const byKey = new Map(resources.map((item) => [resourceKey(item), item]));
  const references: Reference[] = structured.map((row) => {
    const owner = ownerRef(row);
    const target = targetRef(row);
    const issue = relationshipIssue(row, byKey.get(resourceKey(owner)), byKey.get(resourceKey(target)));
    const event = row.ownerDomain === 'calendar' ? dates.get(row.ownerId) : undefined;
    const date = event && parseEventDateSpans(event);
    const historical = event && ((meta && row.cycle !== meta.academicYear)
      || (date && date.spans.length > 0 && date.spans.every((span) => span.end < today)));
    const pending = event && (date?.tba || event.subjectToPresidentialChange);
    return {
      mechanism: 'Structured', owner, target, kind: relationshipKinds[row.kind as RelationshipKind]?.label ?? row.kind,
      status: issue ? (issue === 'Unavailable resource' ? 'Unavailable' :
        /Campus|applicability/.test(issue) ? 'Review' : 'Broken') : row.review ? 'Review' : historical ? 'Historical' : pending ? 'Pending date' : 'Valid',
      issue: issue || (row.review ? 'Editorial verification requested' : ''), section: row.section,
    };
  });
  references.push(...await readContextual(db, byKey, origin));
  return { resources, structured, references };
}

export async function assertRemovalSafe(tx: WriteDb, refs: readonly ResourceRef[]) {
  const keys = new Set(refs.map(resourceKey));
  const { references } = await inspectRelationships(tx);
  const incoming = references.filter((row) => keys.has(resourceKey(row.target)) && !keys.has(resourceKey(row.owner)));
  if (incoming.length) {
    throw new Error(`Resolve ${incoming.length} incoming reference${incoming.length === 1 ? '' : 's'} before removing this resource. Open its Cross-Feature Relationships panel to inspect the affected editors.`);
  }
}

export async function removeOwnedRelationships(tx: WriteDb, refs: readonly ResourceRef[]) {
  for (const ref of refs) {
    await tx.delete(crossFeatureRelationships).where(and(
      eq(crossFeatureRelationships.ownerDomain, ref.domain), eq(crossFeatureRelationships.ownerId, ref.id),
    ));
  }
}

export async function assertGuideSectionsSafe(tx: WriteDb, slug: string, existing: string[], next: string[]) {
  const removed = existing.filter((section) => !next.includes(section));
  if (!removed.length) return;
  const owned = { domain: 'guide' as const, id: slug };
  const { references } = await inspectRelationships(tx);
  if (references.some((row) => resourceKey(row.target) === resourceKey(owned) && row.section && removed.includes(row.section))) {
    throw new Error(`A heading is referenced by another resource. Update the affected reference in Cross-Feature Relationships before removing the heading. ${relationshipEditor(owned)}`);
  }
}

/** Validate newly introduced target identities. Existing broken links remain editable. */
export async function validateNewContextualLinks(tx: WriteDb, owner: Domain, before: string[], after: string[]) {
  const added = [...new Set(after)].filter((href) => !before.includes(href));
  if (added.some((href) => !isSafeHref(href))) throw new Error('Enter a safe web address or a canonical Geary path.');
  const refs = added.flatMap((href) => {
    const target = contextualTarget(href);
    return target && owner !== target.domain ? [target] : [];
  });
  if (!refs.length) return;
  const resources = new Map((await readResources(tx, refs)).map((item) => [resourceKey(item), item]));
  for (const ref of refs) {
    const item = resources.get(resourceKey(ref));
    if (!item?.available || (item.domain === 'guide' && ref.section && !item.sections.includes(ref.section))) {
      throw new Error(`Check the new internal link to ${ref.id}. Its target or guide section is unavailable. Use its canonical URL.`);
    }
  }
}

export async function guardedRemoval<T>(
  db: import('#lib/server/db').GearyDb,
  refs: (tx: WriteDb) => Promise<ResourceRef[]> | ResourceRef[],
  remove: (tx: WriteDb) => Promise<T>,
) {
  const { initializeRelationships } = await import('./managed-relationships');
  await initializeRelationships(db);
  return db.transaction(async (tx) => {
    const removing = await refs(tx);
    await assertRemovalSafe(tx, removing);
    const result = await remove(tx);
    await removeOwnedRelationships(tx, removing);
    return result;
  });
}
