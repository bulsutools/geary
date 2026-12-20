import type { CampusBuilding } from '#lib/map-types';

export interface MapDestination {
  building: string;
  location?: string;
}

export interface ResourceAction {
  href: string;
  label: string;
  destination: 'guide' | 'document' | 'directory' | 'map' | 'calendar';
}

export function directoryRecordHref(collection: string, record: string): string {
  return `/directories/${encodeURIComponent(collection)}?${new URLSearchParams({ record })}`;
}

export function findDirectoryRecord<T extends { id: string }>(records: readonly T[], id: string | null): T | undefined {
  return id ? records.find((record) => record.id === id) : undefined;
}

export function resolveMapHref(buildings: readonly CampusBuilding[], target: MapDestination): string | undefined {
  const building = buildings.find((item) => item.id === target.building && item.interactive !== false);
  if (!building || (target.location && !building.locations.some((item) => item.id === target.location))) return;
  const query = new URLSearchParams({ building: target.building });
  if (target.location) query.set('location', target.location);
  return `/map?${query}`;
}
