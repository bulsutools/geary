import { asc } from 'drizzle-orm';
import { getDb } from '#lib/server/db';
import { mapPaths } from '#lib/server/db/schema';
import type { DirectoryColumn } from '#lib/directory-columns';
import type { CustomDirectoryRecord } from '#lib/directory-schema';
import type { StructuredCollectionSlug } from '#lib/directory-collections';
import type { DbEnv } from '#lib/server/db';
import { CALENDAR_CATEGORY_MAP } from '#lib/calendar-types';
import { LOCATION_CATEGORY_LABELS } from '#lib/map-types';
import { loadMapDataset } from './locations';
import { loadCalendarDataset } from './events';
import { loadAllDocumentsFromDb } from './documents';

export const typedColumns: DirectoryColumn[] = [
  { key: 'name', label: 'Name', type: 'name', filter: false },
  { key: 'category', label: 'Category', type: 'text', filter: true },
  { key: 'details', label: 'Details', type: 'text', filter: false },
  { key: 'links', label: 'Links', type: 'links', filter: false },
];

function record(
  id: string, name: string, category: string, details: string, href: string,
  extraLinks: { kind?: string; label: string; url: string }[] = [],
): CustomDirectoryRecord {
  const mappedExtra = extraLinks
    .filter((link) => link?.url)
    .map((link) => ({
      kind: (['facebook', 'instagram', 'x', 'email', 'website', 'phone'].includes(link.kind ?? '') ? link.kind : 'website') as CustomDirectoryRecord['links'][number]['kind'],
      label: link.label || link.url,
      url: link.url,
    }));
  return {
    id, name, category, details, aliases: [],
    links: [{ kind: 'website', label: 'Open ' + name, url: href }, ...mappedExtra],
  };
}

export async function loadTypedDirectoryRecords(slug: StructuredCollectionSlug, env?: DbEnv, includeInactive = false) {
  switch (slug) {
    case 'university-documents': {
      const documents = await loadAllDocumentsFromDb(env);
      return documents.map((document) => record(document.slug, document.name, document.category, document.shortDescription, '/documents/' + encodeURIComponent(document.slug)));
    }
    case 'academic-calendar-ay-2026-2027': {
      const calendar = await loadCalendarDataset(env, includeInactive);
      return calendar.events.map((event) => record(event.id, event.title,
        CALENDAR_CATEGORY_MAP[event.category]?.label ?? event.category,
        `${event.monthLabel} ${event.dateText} · ${event.academicCycle ?? calendar.meta.academicYear}`,
        '/calendar?' + new URLSearchParams({ month: event.month, event: event.id })));
    }
    case 'campus-map-directory': {
      const db = await getDb(env);
      const [map, paths] = includeInactive
        ? await Promise.all([loadMapDataset(env), db.select().from(mapPaths).orderBy(asc(mapPaths.sortOrder))])
        : [await loadMapDataset(env), []];
      return map.buildings.filter((building) => includeInactive || building.interactive !== false).flatMap((building) => [
        record(building.id, building.name, 'Buildings', '', '/map?' + new URLSearchParams({ building: building.id })),
        ...building.locations.map((location) => record(location.id ? building.id + '::' + location.id : building.id, location.name,
          LOCATION_CATEGORY_LABELS[location.category] ?? location.category,
          [building.name, location.floor, location.notes, location.phone, ...(location.emails ?? [])].filter(Boolean).join(' · '),
          '/map?' + new URLSearchParams({ building: building.id, location: location.id }),
          location.links ?? [])),
        ...(building.colleges ?? []).map((college) => record(building.id + '::' + college.id, college.name, 'Colleges', building.name,
          '/map?' + new URLSearchParams({ building: building.id, location: college.id }))),
      ]).concat(
        map.parks.map((park) => record('park:' + park.id, park.name, 'Parks', '', '/map')),
        map.gates
          .filter((gate) => includeInactive || gate.kind !== 'building-entrance')
          .map((gate) => record('gate:' + gate.id, gate.name, gate.kind === 'building-entrance' ? 'Building entrances' : 'Gates', '', '/map')),
        paths.map((path) => record('walkway:' + path.id, `${path.campus === 'campus2' ? 'Campus 2' : 'Main Campus'} Walkway #${path.sortOrder + 1}`, 'Walkways',
          `${path.campus === 'campus2' ? 'Campus 2' : 'Main Campus'} path`, '/map')),
      );
    }
  }
}
