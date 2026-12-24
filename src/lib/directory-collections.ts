export type CanonicalEntityKind = 'building' | 'location' | 'college' | 'park' | 'gate' | 'walkway' | 'document' | 'event' | 'record' | 'guide';

export function canonicalEntityId(kind: CanonicalEntityKind, id: string | number) {
  return `${kind}:${id}`;
}

export function renamedDirectorySlug(slug: string) {
  if (slug === 'bulsu-programs') return 'bulsu-programs-ay-2027-2028';
}

/** Former University Documents directory URLs map to the standalone documents pages. */
export function universityDocumentsRedirect(record: string | null | undefined, admin = false) {
  const base = admin ? '/admin/documents' : '/documents';
  return record ? base + '/' + encodeURIComponent(record) : base;
}

export const CAMPUS_MAP_DIRECTORY_SLUGS = new Set(['campus-map-directory', 'campus-locations', 'main-campus-locations']);
export const ACADEMIC_CALENDAR_DIRECTORY_SLUGS = new Set(['academic-calendar-ay-2026-2027', 'academic-events', 'academic-calendar-events']);

/** Former Campus Map directory URLs map to the standalone map pages. */
export function campusMapDirectoryRedirect(record: string | null | undefined, admin = false) {
  const base = admin ? '/admin/map' : '/map';
  const trimmed = record?.trim();
  if (!trimmed || trimmed.startsWith('park:') || trimmed.startsWith('gate:') || trimmed.startsWith('walkway:')) {
    return base;
  }
  if (trimmed.includes('::')) {
    const [building, location] = trimmed.split('::');
    if (building && location) return base + '?' + new URLSearchParams({ building, location });
    if (building) return base + '?' + new URLSearchParams({ building });
    return base;
  }
  return base + '?' + new URLSearchParams({ building: trimmed });
}

/** Former Academic Calendar directory URLs map to the standalone calendar pages. */
export function academicCalendarDirectoryRedirect(record: string | null | undefined, admin = false) {
  if (admin) return '/admin/calendar';
  const trimmed = record?.trim();
  return trimmed ? '/calendar?' + new URLSearchParams({ event: trimmed }) : '/calendar';
}
