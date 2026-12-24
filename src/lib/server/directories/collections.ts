import { asc } from 'drizzle-orm';
import { getDb } from '#lib/server/db';
import { mapPaths } from '#lib/server/db/schema';
import type { DirectoryColumn } from '#lib/directory-columns';
import { mapLocationLinks } from '#lib/map-location-links';
import { directoryLinkSchema, type CustomDirectoryRecord, type DirectoryLink } from '#lib/directory-schema';
import type { StructuredCollectionSlug } from '#lib/directory-collections';
import type { DbEnv } from '#lib/server/db';
import { CALENDAR_CATEGORY_MAP } from '#lib/calendar-types';
import { LOCATION_CATEGORY_LABELS } from '#lib/map-types';
import { loadMapDataset } from './locations';
import { loadCalendarDataset } from './events';

export const typedColumns: DirectoryColumn[] = [
  { key: 'name', label: 'Name', type: 'name', filter: false },
  { key: 'category', label: 'Category', type: 'text', filter: true },
  { key: 'details', label: 'Details', type: 'text', filter: false },
  { key: 'links', label: 'Links', type: 'links', filter: false },
];

export const campusMapColumns: DirectoryColumn[] = [
  { key: 'name', label: 'Name', type: 'name', filter: false },
  { key: 'category', label: 'Category', type: 'text', filter: true },
  { key: 'building', label: 'Building', type: 'text', filter: false },
  { key: 'floor', label: 'Floor', type: 'text', filter: false },
  { key: 'links', label: 'Links', type: 'links', filter: false },
];

function record(
  id: string, name: string, category: string, details: string, href: string,
  extraLinks: DirectoryLink[] = [],
  extra: Pick<CustomDirectoryRecord, 'subtitle' | 'values'> = {},
): CustomDirectoryRecord {
  return {
    id, name, category, details, aliases: [], ...extra,
    links: [{ kind: 'website', label: 'Open ' + name, url: href }, ...extraLinks],
  };
}

export async function loadTypedDirectoryRecords(slug: StructuredCollectionSlug, env?: DbEnv, includeInactive = false) {
  switch (slug) {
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
          [...contactLinks(location.phone, location.emails), ...mapLocationLinks(location.links)],
          {
            values: { building: building.name, ...(location.floor ? { floor: location.floor } : {}) },
            ...(location.notes ? { subtitle: location.notes } : {}),
          })),
        ...(building.colleges ?? []).map((college) => record(building.id + '::' + college.id, college.name, 'Colleges', building.name,
          '/map?' + new URLSearchParams({ building: building.id, location: college.id }), [], { values: { building: building.name } })),
      ]).concat(
        map.parks.map((park) => record('park:' + park.id, park.name, 'Parks', '', '/map')),
        map.gates
          .filter((gate) => includeInactive || gate.kind !== 'building-entrance')
          .map((gate) => record('gate:' + gate.id, gate.name, gate.kind === 'building-entrance' ? 'Building entrances' : 'Gates', '', '/map')),
        paths.map((path) => record('walkway:' + path.id, `${path.campus === 'campus2' ? 'Campus 2' : 'Main Campus'} Walkway #${path.sortOrder + 1}`, 'Walkways',
          `${path.campus === 'campus2' ? 'Campus 2' : 'Main Campus'} path`, '/map', [], { subtitle: `${path.campus === 'campus2' ? 'Campus 2' : 'Main Campus'} path` })),
      );
    }
  }
}

/** Phone and email contacts as tel:/mailto: icon links; invalid entries are dropped. */
function contactLinks(phone?: string, emails: string[] = []): DirectoryLink[] {
  const tel = phone?.replace(/[^+0-9]/g, '') ?? '';
  return [
    ...(phone?.trim() && /[0-9]/.test(tel) ? [{ kind: 'phone' as const, label: 'Call ' + phone.trim(), url: 'tel:' + tel }] : []),
    ...emails.flatMap((email) => {
      const address = email.trim();
      const parsed = directoryLinkSchema.safeParse({ kind: 'email', label: 'Email ' + address, url: 'mailto:' + address });
      return parsed.success && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) ? [parsed.data] : [];
    }),
  ];
}
