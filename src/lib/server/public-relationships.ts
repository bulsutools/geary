import type { CalendarApiResponse } from '#lib/calendar-types';
import { formatIsoDateReadable, parseEventDateSpans } from '#lib/calendar';
import type { ResourceRef } from '#lib/cross-feature';
import type { DocumentIssuingOffice } from '#lib/document-schema';
import type { ResourceAction } from '#lib/resource-links';
import { getDb, type DbEnv } from '#lib/server/db';
import { ownerRef, readRelationships, relationshipIssue, relationshipsInitialized, targetRef } from './managed-relationships';
import { readResources, resourceKey } from './relationship-catalog';
import { loadCalendarDataset } from './repositories/calendar';
import type { GuideSchedule } from './calendar-integrations';
import { issuingOfficeId } from './relationship-pilots';

async function resolved(refs: ResourceRef[], env?: DbEnv) {
  const db = await getDb(env);
  if (!await relationshipsInitialized(db)) return undefined;
  const rows = await readRelationships(db, refs);
  const resources = new Map((await readResources(db, rows.flatMap((row) => [ownerRef(row), targetRef(row)])))
    .map((item) => [resourceKey(item), item]));
  return rows.flatMap((row) => {
    const owner = resources.get(resourceKey(ownerRef(row)));
    const target = resources.get(resourceKey(targetRef(row)));
    return owner && target && !row.review && !relationshipIssue(row, owner, target)
      ? [{ row, owner, target }] : [];
  });
}

export async function managedOfficeActions(ids: string[], env?: DbEnv) {
  const relations = await resolved(ids.map((id) => ({ domain: 'directory', id: 'bulsu-offices:' + id })), env);
  if (!relations) return;
  const result: Record<string, ResourceAction[]> = {};
  for (const { row, owner, target } of relations) {
    if (row.kind === 'office-location') {
      (result[owner.id.split(':')[1]!] ??= []).unshift({ href: target.href, label: 'View on campus map', destination: 'map' });
    } else if (row.kind === 'issuing-office') {
      (result[target.id.split(':')[1]!] ??= []).push({ href: owner.href, label: owner.title, destination: 'document' });
    } else if (owner.domain === 'guide' && target.office) {
      const entries = result[target.id.split(':')[1]!] ??= [];
      if (!entries.some(({ href }) => href === owner.href)) entries.push({ href: owner.href, label: owner.title, destination: 'guide' });
    }
  }
  return result;
}

export async function managedMapActions(ids: string[], env?: DbEnv) {
  const locations = await resolved(ids.map((id) => ({ domain: 'map', id })), env);
  if (!locations) return;
  const result: Record<string, ResourceAction[]> = {};
  const offices = locations.filter(({ row }) => row.kind === 'office-location');
  const issuers = await resolved(offices.map(({ owner }) => owner), env) ?? [];
  function add(id: string, action: ResourceAction) {
    const items = result[id.replace('::', '/')] ??= [];
    if (!items.some(({ href }) => href === action.href)) items.push(action);
  }
  for (const { row, owner, target } of locations) {
    if (row.kind === 'map-procedure') {
      add(owner.id, { href: target.href + (row.section ? '#' + encodeURIComponent(row.section) : ''), label: row.label || target.title, destination: 'guide' });
    } else if (row.kind === 'guide-destination') {
      add(target.id, { href: owner.href, label: owner.title, destination: 'guide' });
    }
  }
  for (const { owner, target } of offices) {
    add(target.id, { href: owner.href, label: 'View office details', destination: 'directory' });
    for (const issuer of issuers.filter(({ row, target: office }) => row.kind === 'issuing-office' && office.id === owner.id)) {
      add(target.id, { href: issuer.owner.href, label: issuer.owner.title, destination: 'document' });
    }
  }
  return result;
}

export async function managedDocumentOffice(slug: string, office: DocumentIssuingOffice | undefined, env?: DbEnv) {
  const relations = await resolved([{ domain: 'document', id: slug }], env);
  const issuer = relations?.find(({ row }) => row.kind === 'issuing-office');
  if (!relations) return office;
  if (!issuer) {
    // Document copy can still describe an issuing office, but legacy directions
    // must not reappear after its structured association is removed or flagged.
    return office && issuingOfficeId(office) ? { ...office, mapHref: undefined } : office;
  }
  const offices = await resolved([issuer.target], env);
  const location = offices?.find(({ row }) => row.kind === 'office-location')?.target;
  const originalId = issuingOfficeId(office);
  const keepsOriginalOffice = Boolean(originalId && issuer.target.id === 'bulsu-offices:' + originalId);
  return {
    ...(keepsOriginalOffice ? office : {}),
    name: issuer.target.title,
    campus: office?.campus === 'Main Campus (with loss report at OSAS)' && issuer.target.campus === 'Main Campus'
      ? office.campus : issuer.target.campus,
    location: location?.id.includes('::') ? location.detail : location?.title,
    mapHref: location?.href,
  };
}

export async function managedCalendarActions(calendar: CalendarApiResponse, env?: DbEnv) {
  const relations = await resolved(calendar.events.map((event) => ({ domain: 'calendar', id: event.id })), env);
  if (!relations) return;
  const result: Record<string, ResourceAction[]> = {};
  for (const { row, owner, target } of relations) {
    if (owner.domain !== 'calendar' || owner.cycle !== calendar.meta.academicYear) continue;
    (result[owner.id] ??= []).push({
      href: target.href + (row.section ? '#' + encodeURIComponent(row.section) : ''),
      label: row.label || target.title, destination: target.domain,
    });
  }
  return result;
}

export async function managedGuideLinks(slug: string, today: string, env?: DbEnv) {
  const relations = await resolved([{ domain: 'guide', id: slug }], env);
  if (!relations) return;
  const calendar = relations.some(({ row }) => row.kind === 'event-procedure' && row.upcoming)
    ? await loadCalendarDataset(env).catch(() => undefined) : undefined;
  const byId = new Map(calendar?.events.map((event) => [event.id, event]) ?? []);
  const actions: ResourceAction[] = [];
  const schedules: { firstDate: string; schedule: GuideSchedule }[] = [];
  for (const { row, owner, target } of relations) {
    if (owner.domain === 'guide') {
      actions.push({ href: target.href, label: row.label || target.title, destination: target.domain });
    } else if (row.kind === 'event-procedure' && row.upcoming && row.section && owner.cycle === calendar?.meta.academicYear) {
      const event = byId.get(owner.id);
      if (!event || event.subjectToPresidentialChange) continue;
      const { spans, tba } = parseEventDateSpans(event);
      const remaining = spans.filter((span) => span.end >= today);
      if (tba || !remaining.length) continue;
      schedules.push({ firstDate: remaining[0]!.start, schedule: {
        heading: row.section, title: owner.title,
        date: remaining.map(({ start, end }) => start === end ? formatIsoDateReadable(start)
          : `${formatIsoDateReadable(start)} – ${formatIsoDateReadable(end)}`).join(', '),
        action: { href: owner.href, label: owner.title, destination: 'calendar' },
      } });
    }
  }
  return { actions, schedules: schedules.sort((a, b) => a.firstDate.localeCompare(b.firstDate)).map(({ schedule }) => schedule) };
}

export async function relatedGuidesForDocument(slug: string, env?: DbEnv): Promise<ResourceAction[]> {
  const relations = await resolved([{ domain: 'document', id: slug }], env);
  return (relations ?? []).filter(({ row }) => row.kind === 'guide-document')
    .map(({ owner }) => ({ href: owner.href, label: owner.title, destination: 'guide' }));
}


export async function managedDirectoryLinks(slug: string, env?: DbEnv) {
  const relations = await resolved([{ domain: 'directory', id: slug }], env);
  return relations?.filter(({ row }) => row.kind === 'directory-procedure').map(({ row, target }): ResourceAction => ({
    href: target.href + (row.section ? '#' + encodeURIComponent(row.section) : ''),
    label: row.label || target.title, destination: 'guide',
  }));
}
