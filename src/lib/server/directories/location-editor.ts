import { asc, eq } from 'drizzle-orm';
import { getDb, type DbEnv } from '#lib/server/db';
import { mapPaths } from '#lib/server/db/schema';
import { LOCATION_CATEGORY_LABELS } from '#lib/map-types';
import { loadMapDataset } from './locations';
import { updateMapBuilding, upsertMapPark, upsertMapGate, upsertMapLocation, upsertMapCollege, updateMapConfigPaths } from '#lib/server/repositories/admin';
import type { CachePurgeEnv } from '#lib/server/cache-purge';

export type LocationEditField = {
  key: string; label: string; type: 'text' | 'number' | 'textarea' | 'checkbox' | 'select';
  value: string | boolean; options?: { value: string; label: string }[];
};
export type LocationEditRecord = { id: string; name: string; fields: LocationEditField[] };

export async function loadLocationEditRecord(id: string, env?: DbEnv): Promise<LocationEditRecord | undefined> {
  const map = await loadMapDataset(env);
  const building = map.buildings.find((item) => item.id === id);
  function fields(values: Record<string, string | number | boolean | null | undefined>): LocationEditField[] {
    const labels: Record<string, string> = {
      name: 'Name', shortLabel: 'Short label', summary: 'Description', floors: 'Floors',
      centerX: 'Center X', centerY: 'Center Y', svgPath: 'SVG path', interactive: 'Visible on public map',
      floor: 'Floor', category: 'Category', notes: 'Notes', keywords: 'Keywords (comma-separated)',
      x: 'X', y: 'Y',
    };
    return Object.entries(values).map(([key, value]) => ({
      key, label: labels[key] ?? key,
      type: key === 'category' ? 'select' : typeof value === 'boolean' ? 'checkbox' : typeof value === 'number' || key === 'floors' ? 'number'
        : ['svgPath', 'summary', 'notes'].includes(key) ? 'textarea' : 'text',
      value: typeof value === 'boolean' ? value : String(value ?? ''),
      ...(key === 'category' ? { options: Object.entries(LOCATION_CATEGORY_LABELS).map(([v, label]) => ({ value: v, label })) } : {}),
    }));
  }
  if (building) return { id, name: building.name, fields: fields({
    name: building.name, shortLabel: building.shortLabel, summary: building.summary,
    floors: building.floors, centerX: building.center.x, centerY: building.center.y, svgPath: building.svgPath,
    interactive: building.interactive !== false,
  }) };
  for (const parent of map.buildings) {
    const location = parent.locations.find((item) => parent.id + '::' + item.id === id);
    if (location) return { id, name: location.name, fields: fields({
      name: location.name, floor: location.floor, category: location.category, notes: location.notes,
      keywords: location.keywords?.join(', '),
    }) };
    const college = parent.colleges?.find((item) => parent.id + '::' + item.id === id);
    if (college) return { id, name: college.name, fields: fields({ name: college.name, keywords: college.keywords?.join(', ') }) };
  }
  const park = map.parks.find((item) => 'park:' + item.id === id);
  if (park) return { id, name: park.name, fields: fields({ name: park.name, centerX: park.center.x, centerY: park.center.y, svgPath: park.svgPath }) };
  const gate = map.gates.find((item) => 'gate:' + item.id === id);
  if (gate) return { id, name: gate.name, fields: fields({ name: gate.name, x: gate.x, y: gate.y }) };
  const db = await getDb(env);
  const [path] = await db.select().from(mapPaths).where(eq(mapPaths.id, id.replace(/^walkway:/, '')));
  if (path) return { id, name: 'Walkway', fields: fields({ svgPath: path.svgPath }) };
}

export async function saveLocationEditRecord(id: string, form: FormData, actor: string, env?: DbEnv & CachePurgeEnv) {
  const map = await loadMapDataset(env);
  const text = (key: string) => String(form.get(key) ?? '');
  const numeric = (key: string) => Number(text(key));
  const keywords = text('keywords').split(',').map((word) => word.trim()).filter(Boolean);
  const building = map.buildings.find((item) => item.id === id);
  if (building) {
    return updateMapBuilding({
      id, name: text('name'), shortLabel: text('shortLabel'), summary: text('summary'),
      floors: text('floors') ? numeric('floors') : null, centerX: numeric('centerX'), centerY: numeric('centerY'),
      svgPath: text('svgPath'), interactive: form.has('interactive'),
    }, actor, env);
  }
  for (const parent of map.buildings) {
    const location = parent.locations.find((item) => parent.id + '::' + item.id === id);
    if (location) return upsertMapLocation({
      buildingId: parent.id, locationId: location.id, name: text('name'), floor: text('floor'),
      category: text('category'), notes: text('notes'), keywords, articleSlug: location.articleSlug,
    }, actor, env);
    const college = parent.colleges?.find((item) => parent.id + '::' + item.id === id);
    if (college) return upsertMapCollege({ buildingId: parent.id, collegeId: college.id, name: text('name'), keywords }, actor, env);
  }
  const park = map.parks.find((item) => 'park:' + item.id === id);
  if (park) return upsertMapPark({ id: park.id, name: text('name'), svgPath: text('svgPath'), centerX: numeric('centerX'), centerY: numeric('centerY') }, actor, env);
  const gate = map.gates.find((item) => 'gate:' + item.id === id);
  if (gate) return upsertMapGate({ id: gate.id, kind: gate.kind ?? 'gate', name: text('name'), x: numeric('x'), y: numeric('y') }, actor, env);
  const paths = await (await getDb(env)).select().from(mapPaths).orderBy(asc(mapPaths.sortOrder));
  const path = paths.find((item) => 'walkway:' + item.id === id);
  if (!path) throw new Error('Location not found.');
  const updated = paths.map((item) => item.id === path.id ? { ...item, svgPath: text('svgPath') } : item);
  return updateMapConfigPaths({
    paths: updated.filter((item) => item.campus === 'main').map((item) => item.svgPath),
    campus2Paths: updated.filter((item) => item.campus === 'campus2').map((item) => item.svgPath),
  }, actor, env);
}
