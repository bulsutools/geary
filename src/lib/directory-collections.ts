export const structuredCollections = {
  'campus-map-directory': {
    kind: 'location', title: 'Campus Map Directory', description: 'Buildings, offices, facilities, parks, entrances, and campus paths.',
    icon: 'campus', presentation: '/map', editor: '/admin/map',
  },
  'academic-calendar-ay-2026-2027': {
    kind: 'event', title: 'Academic Calendar (A.Y. 2026-2027)', description: 'Academic dates, deadlines, and university calendar events.',
    icon: 'academics', presentation: '/calendar', editor: '/admin/calendar',
  },
} as const;

export type StructuredCollectionSlug = keyof typeof structuredCollections;
export type CanonicalEntityKind = 'building' | 'location' | 'college' | 'park' | 'gate' | 'walkway' | 'document' | 'event' | 'record' | 'guide';

export function canonicalEntityId(kind: CanonicalEntityKind, id: string | number) {
  return `${kind}:${id}`;
}

export function structuredCollection(slug: string) {
  return Object.hasOwn(structuredCollections, slug) ? structuredCollections[slug as StructuredCollectionSlug] : undefined;
}

export function renamedDirectorySlug(slug: string) {
  if (slug === 'campus-locations' || slug === 'main-campus-locations') return 'campus-map-directory';
  if (slug === 'academic-events' || slug === 'academic-calendar-events') return 'academic-calendar-ay-2026-2027';
  if (slug === 'bulsu-programs') return 'bulsu-programs-ay-2027-2028';
}

/** Former University Documents directory URLs map to the standalone documents pages. */
export function universityDocumentsRedirect(record: string | null | undefined, admin = false) {
  const base = admin ? '/admin/documents' : '/documents';
  return record ? base + '/' + encodeURIComponent(record) : base;
}
