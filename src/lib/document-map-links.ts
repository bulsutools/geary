import type { CampusBuilding } from '#lib/map-types';
import { resolveMapHref } from '#lib/resource-links';

export type DocumentLocationPart = { text: string; href?: string };
export type DocumentOfficeOption = { id: string; name: string; campus: string; mapHref?: string };

export function savedOfficeMapHref(buildings: readonly CampusBuilding[], href?: string) {
  if (!href) return;
  try {
    const url = new URL(href, 'https://geary.bulsu.tools');
    const building = url.searchParams.get('building');
    const location = url.searchParams.get('location');
    if (url.origin === 'https://geary.bulsu.tools' && url.pathname === '/map' && building) {
      return resolveMapHref(buildings, { building, ...(location ? { location } : {}) });
    }
  } catch {
    // Invalid destinations are displayed as plain text.
  }
}
