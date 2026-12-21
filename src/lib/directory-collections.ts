export const structuredCollections = {
  'main-campus-locations': {
    kind: 'location', title: 'Main Campus Locations', description: 'Buildings, offices, facilities, parks, entrances, and campus paths.',
    icon: 'campus', presentation: '/map', editor: '/admin/map',
  },
  'university-documents': {
    kind: 'document', title: 'University Documents', description: 'University records, forms, and the procedures for obtaining them.',
    icon: 'document', presentation: '/documents', editor: '/admin/documents',
  },
  'academic-calendar-events': {
    kind: 'event', title: 'Academic Calendar Events', description: 'Academic dates, deadlines, and university calendar events.',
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
