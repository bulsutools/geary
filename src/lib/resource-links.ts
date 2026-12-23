import type { Domain } from '#lib/geary-resources';

export interface MapDestination {
  building: string;
  location?: string;
}

export type MapLinkBuilding = {
  id: string;
  interactive?: boolean;
  locations: readonly { id: string }[];
};

export interface ResourceAction {
  href: string;
  label: string;
  destination: 'guide' | 'document' | 'directory' | 'map' | 'calendar';
}

export type GuideCardPreview = {
  action: ResourceAction;
  detail?: string;
  applicability?: string;
};

export function directoryRecordHref(collection: string, record: string): string {
  return `/directories/${encodeURIComponent(collection)}?${new URLSearchParams({ record })}`;
}

export function findDirectoryRecord<T extends { id: string }>(records: readonly T[], id: string | null): T | undefined {
  return id ? records.find((record) => record.id === id) : undefined;
}

export function resolveMapHref(buildings: readonly MapLinkBuilding[], target: MapDestination): string | undefined {
  const building = buildings.find((item) => item.id === target.building && item.interactive !== false);
  if (!building || (target.location && !building.locations.some((item) => item.id === target.location))) return;
  const query = new URLSearchParams({ building: target.building });
  if (target.location) query.set('location', target.location);
  return `/map?${query}`;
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
