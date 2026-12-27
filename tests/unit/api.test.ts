/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';
import { GET as getCalendar, OPTIONS as optionsCalendar } from '../../src/routes/api/v1/calendar/+server';
import { GET as getMap, OPTIONS as optionsMap } from '../../src/routes/api/v1/map/+server';
import { GET as getBuilding, OPTIONS as optionsBuilding } from '../../src/routes/api/v1/map/buildings/[id]/+server';
import type { CalendarApiResponse } from '../../src/lib/calendar-types';
import type { CampusBuilding, MapApiResponse } from '../../src/lib/map-types';
import {
  loadAllArticles,
  loadArticleBySlug,
  loadDynamicCategories,
  loadSearchIndex,
} from '../../src/lib/server/repositories/articles';

process.env.TURSO_DATABASE_URL ||= 'file:local.db';

function makeEvent<T extends { url: URL }>(url: string): T {
  return { url: new URL(url, 'https://geary.bulsu.tools'), params: {} } as unknown as T;
}

function makeBuildingEvent(id: string) {
  return {
    url: new URL(`https://geary.bulsu.tools/api/v1/map/buildings/${id}`),
    params: { id },
  } as unknown as Parameters<typeof getBuilding>[0];
}

describe('v1 API endpoints (/api/v1/calendar, /api/v1/map)', () => {
  test('GET /api/v1/calendar returns full dataset with CORS and cache headers', async () => {
    const res = await getCalendar(makeEvent('/api/v1/calendar'));
    expect(res.status).toBe(200);
    expect(res.headers.get('access-control-allow-origin')).toBe('*');
    expect(res.headers.get('cache-control')).toContain('s-maxage=3600');

    const body = (await res.json()) as CalendarApiResponse;
    expect(body.meta.academicYear).toBe('AY 2026–2027');
    expect(body.categories.length).toBeGreaterThan(0);
    expect(body.events.length).toBeGreaterThan(150);
  });

  test('GET /api/v1/calendar filters by category, month, and q, and rejects invalid params', async () => {
    const filtered = await getCalendar(makeEvent('/api/v1/calendar?category=holiday&month=2026-12'));
    expect(filtered.status).toBe(200);
    const filteredBody = (await filtered.json()) as CalendarApiResponse;
    expect(filteredBody.events.length).toBeGreaterThan(0);
    expect(filteredBody.events.every((e) => e.category === 'holiday' && e.month === '2026-12')).toBe(true);

    const badCat = await getCalendar(makeEvent('/api/v1/calendar?category=bogus'));
    expect(badCat.status).toBe(400);
    expect(badCat.headers.get('cache-control')).toBe('no-store');

    const badMonth = await getCalendar(makeEvent('/api/v1/calendar?month=2026-99'));
    expect(badMonth.status).toBe(400);
  });

  test('GET /api/v1/map returns full map dataset and supports q, category, and building filters', async () => {
    const res = await getMap(makeEvent('/api/v1/map'));
    expect(res.status).toBe(200);
    expect(res.headers.get('access-control-allow-origin')).toBe('*');
    expect(res.headers.get('cache-control')).toContain('s-maxage=3600');

    const body = (await res.json()) as MapApiResponse & { attribution: unknown };
    expect(body.attribution).toMatchObject({
      credit: '© OpenStreetMap contributors',
      license: 'ODbL-1.0',
      licenseUrl: 'https://opendatacommons.org/licenses/odbl/1-0/',
      datasetUrl: '/api/v1/map',
    });
    expect(body.buildings.length).toBeGreaterThan(10);
    expect(body.parks.length).toBeGreaterThan(0);
    expect(body.gates.length).toBeGreaterThan(0);

    const searchRes = await getMap(makeEvent('/api/v1/map?q=CICT'));
    expect(searchRes.status).toBe(200);
    const searchBody = (await searchRes.json()) as typeof body;
    expect(searchBody.attribution).toEqual(body.attribution);
    expect(searchBody.buildings.some((b) => b.id === 'pimentel-hall')).toBe(true);

    const badCat = await getMap(makeEvent('/api/v1/map?category=invalid'));
    expect(badCat.status).toBe(400);

    expect(body.campus.id).toBe('main');
    expect(body.campuses.map((c) => c.id)).toEqual([
      'main',
      'sarmiento',
      'bustos',
      'meneses',
      'hagonoy',
      'san-rafael',
    ]);

    const bustosRes = await getMap(makeEvent('/api/v1/map?campus=bustos'));
    expect(bustosRes.status).toBe(200);
    const bustosBody = (await bustosRes.json()) as typeof body;
    expect(bustosBody.campus).toMatchObject({
      id: 'bustos',
      name: 'Bustos Campus',
      shortName: 'Bustos',
      municipality: 'Bustos',
    });
    expect(bustosBody.viewBox).toBe('0 0 1000 850');
    expect(bustosBody.buildings.length).toBeGreaterThan(0);
    expect(bustosBody.buildings.every((b) => b.interactive !== false)).toBe(true);
    expect(bustosBody.buildings.some((b) => b.name === 'Pancho Hall')).toBe(true);

    const sanRafaelRes = await getMap(makeEvent('/api/v1/map?campus=san-rafael'));
    expect(sanRafaelRes.status).toBe(200);
    const sanRafaelBody = (await sanRafaelRes.json()) as typeof body;
    expect(sanRafaelBody.buildings.length).toBeGreaterThan(0);
    expect(sanRafaelBody.buildings.every((b) => b.interactive === false)).toBe(true);

    const missingCampus = await getMap(makeEvent('/api/v1/map?campus=nonexistent'));
    expect(missingCampus.status).toBe(404);
  });

  test('GET /api/v1/map/buildings/[id] returns building or 404', async () => {
    const found = await getBuilding(makeBuildingEvent('pimentel-hall'));
    expect(found.status).toBe(200);
    const foundBody = (await found.json()) as { building: CampusBuilding; attribution: unknown };
    expect(foundBody.building.id).toBe('pimentel-hall');
    expect(foundBody.attribution).toMatchObject({ license: 'ODbL-1.0', datasetUrl: '/api/v1/map' });

    const missing = await getBuilding(makeBuildingEvent('does-not-exist'));
    expect(missing.status).toBe(404);
    expect(missing.headers.get('cache-control')).toBe('no-store');
  });

  test('OPTIONS preflight returns 204 with CORS headers', async () => {
    const responses = await Promise.all([
      optionsCalendar({} as Parameters<typeof optionsCalendar>[0]),
      optionsMap({} as Parameters<typeof optionsMap>[0]),
      optionsBuilding({} as Parameters<typeof optionsBuilding>[0]),
    ]);
    for (const res of responses) {
      expect(res.status).toBe(204);
      expect(res.headers.get('access-control-allow-origin')).toBe('*');
    }
  });

  test('Turso/libSQL articles repository loads seeded articles, categories, and search index', async () => {
    const all = await loadAllArticles();
    expect(all.length).toBeGreaterThanOrEqual(27);

    const sample = await loadArticleBySlug('can-i-graduate-with-honors');
    expect(sample).toBeDefined();
    expect(sample?.data.title.length).toBeGreaterThan(0);
    expect(sample?.html.length).toBeGreaterThan(0);

    const categories = await loadDynamicCategories();
    expect(categories.length).toBeGreaterThan(0);

    const index = await loadSearchIndex();
    expect(index.length).toBe(all.length);
  });
});
