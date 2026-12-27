import { describe, expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { LEGACY_ARTICLE_TO_DOCUMENT_SLUG, loadDocumentBySlug } from '../../src/content/documents';
import { CAMPUS_BUILDINGS } from '../../src/lib/server/data/campus-map';
import {
  clampViewBox,
  computePanViewBox,
  computePinchViewBox,
  computeZoomViewBox,
  DEFAULT_MAP_VIEWBOX,
  focusBuildingViewBox,
  getCollegeShortLabel,
  getLocationType,
  groupLocationsByFloor,
  parseViewBox,
  partitionBuildingLocations,
  searchCampusLocations,
} from '../../src/lib/map-search';

const ARTICLES_DIR = resolve(import.meta.dir, '..', '..', 'src', 'content', 'articles');

describe('TC-UNIT-06: Campus map search, directory integrity, and viewBox math', () => {
  test('matches indoor locations cleanly and identifies their parent building', () => {
    const cictMatches = searchCampusLocations(CAMPUS_BUILDINGS, 'CICT');
    expect(cictMatches.length).toBeGreaterThan(0);
    expect(cictMatches[0]?.buildingId).toBe('pimentel-hall');
    expect(cictMatches[0]?.buildingName).toBe('Pimentel Hall');

    const ccjeMatches = searchCampusLocations(CAMPUS_BUILDINGS, 'CCJE');
    expect(ccjeMatches.length).toBeGreaterThan(0);
    expect(ccjeMatches[0]?.buildingId).toBe('ccje-building');
    expect(ccjeMatches[0]?.buildingName).toBe('CCJE Building');

    const kaEkekMatches = searchCampusLocations(CAMPUS_BUILDINGS, 'Ka Ekek');
    expect(kaEkekMatches.length).toBeGreaterThan(0);
    expect(kaEkekMatches[0]?.buildingId).toBe('con-canteen');
    expect(kaEkekMatches[0]?.buildingName).toBe('CON Canteen');
  });

  test('filters by location category without throwing on special regex characters', () => {
    const emptyWithSpecialChars = searchCampusLocations(
      CAMPUS_BUILDINGS,
      '([cict?.*])',
      'classrooms'
    );
    expect(Array.isArray(emptyWithSpecialChars)).toBe(true);
    expect(emptyWithSpecialChars).toHaveLength(0);

    const foodLocations = searchCampusLocations(CAMPUS_BUILDINGS, '', 'food');
    expect(foodLocations.length).toBeGreaterThanOrEqual(2);
    expect(foodLocations.every((m) => m.category === 'food')).toBe(true);
  });

  test('every location articleSlug in CAMPUS_BUILDINGS points to an existing article or migrated document', () => {
    const missing: string[] = [];
    for (const building of CAMPUS_BUILDINGS) {
      for (const loc of building.locations) {
        if (!loc.articleSlug) continue;
        const filePath = resolve(ARTICLES_DIR, `${loc.articleSlug}.md`);
        const hasDocument =
          Boolean(loadDocumentBySlug(loc.articleSlug)) ||
          LEGACY_ARTICLE_TO_DOCUMENT_SLUG.has(loc.articleSlug);
        if (!existsSync(filePath) && !hasDocument) {
          missing.push(`${building.id}/${loc.id} -> ${loc.articleSlug}.md`);
        }
      }
    }
    expect(missing).toEqual([]);
  });

  test('viewBox zoom and building focus stay clamped within campus canvas bounds', () => {
    const zoomedIn = computeZoomViewBox(DEFAULT_MAP_VIEWBOX, 2);
    expect(zoomedIn.width).toBe(DEFAULT_MAP_VIEWBOX.width / 2);
    expect(zoomedIn.height).toBe(DEFAULT_MAP_VIEWBOX.height / 2);

    const overZoomedOut = computeZoomViewBox(DEFAULT_MAP_VIEWBOX, 0.2);
    expect(overZoomedOut).toEqual(DEFAULT_MAP_VIEWBOX);

    const focused = focusBuildingViewBox({ center: { x: -110, y: -510 } }, 480);
    expect(focused.x).toBe(DEFAULT_MAP_VIEWBOX.x);
    expect(focused.y).toBe(DEFAULT_MAP_VIEWBOX.y);
    expect(focused.width).toBe(480);

    const satBounds = parseViewBox('0 0 1000 850');
    const satZoomed = computeZoomViewBox(satBounds, 2, undefined, satBounds);
    expect(satZoomed.width).toBe(500);
    expect(satZoomed.height).toBe(425);
    expect(clampViewBox({ x: -200, y: -200, width: 2000, height: 2000 }, satBounds)).toEqual(satBounds);
  });

  test('computePinchViewBox and computePanViewBox zoom around focal midpoint and pan within bounds', () => {
    const svgRect = {
      left: 0,
      top: 0,
      width: DEFAULT_MAP_VIEWBOX.width,
      height: DEFAULT_MAP_VIEWBOX.height,
    };
    const midY = svgRect.height / 2;
    const pinchedOut = computePinchViewBox(
      DEFAULT_MAP_VIEWBOX,
      svgRect,
      { x: svgRect.width * 0.4, y: midY },
      { x: svgRect.width * 0.6, y: midY },
      { x: svgRect.width * 0.3, y: midY },
      { x: svgRect.width * 0.7, y: midY }
    );
    expect(pinchedOut.width).toBe(DEFAULT_MAP_VIEWBOX.width / 2);
    expect(pinchedOut.x).toBe(DEFAULT_MAP_VIEWBOX.x + DEFAULT_MAP_VIEWBOX.width * 0.25);
    expect(pinchedOut.y).toBe(DEFAULT_MAP_VIEWBOX.y + DEFAULT_MAP_VIEWBOX.height * 0.25);

    const panned = computePanViewBox(pinchedOut, -100, -50, svgRect);
    expect(panned.x).toBe(pinchedOut.x + 50);
    expect(panned.y).toBe(pinchedOut.y + 25);
  });

  test('partitionBuildingLocations puts colleges first, then Ground -> 1st..N floors alphabetically, then floorless/non-numeric last alphabetically', () => {
    const pimentel = CAMPUS_BUILDINGS.find((b) => b.id === 'pimentel-hall');
    expect(pimentel).toBeDefined();
    const { colleges, others } = partitionBuildingLocations(pimentel!.locations);
    expect(colleges).toEqual([]);
    expect(others.length).toBe(pimentel!.locations.length);
    expect(others[0]?.floor).toBe('1st Floor');
    expect(others[0]?.name).toBe('A1');

    const mixed = partitionBuildingLocations([
      { id: '1', name: 'Zeta Room', category: 'classrooms' },
      { id: '2', name: 'Back Room', floor: 'Back', category: 'student-services' },
      { id: '3', name: 'Second B', floor: '2nd Floor', category: 'classrooms' },
      { id: '4', name: 'Ground Office', floor: 'Ground Floor', category: 'offices' },
      { id: '5', name: 'Laboratory High School', category: 'classrooms' },
      { id: '6', name: 'First A', floor: '1st Floor', category: 'classrooms' },
      { id: '7', name: 'Second A', floor: '2nd Floor', category: 'classrooms' },
    ]);
    expect(mixed.colleges.map((c) => c.name)).toEqual(['Laboratory High School']);
    expect(mixed.others.map((o) => o.name)).toEqual([
      'Ground Office',
      'First A',
      'Second A',
      'Second B',
      'Back Room',
      'Zeta Room',
    ]);
  });

  test('groupLocationsByFloor groups numeric/ground floors and named subtitles as accordions, keeping floorless items last', () => {
    const grouped = groupLocationsByFloor([
      { id: '1', name: 'Zeta Room', category: 'classrooms' },
      { id: '2', name: 'Lactation Room', floor: 'Back', category: 'student-services' },
      { id: '3', name: 'Second B', floor: '2nd Floor', category: 'classrooms' },
      { id: '4', name: 'Ground Office', floor: 'Ground Floor', category: 'offices' },
      { id: '5', name: 'First A', floor: '1st Floor', category: 'classrooms' },
      { id: '6', name: 'Second A', floor: '2nd Floor', category: 'classrooms' },
    ]);

    expect(grouped.floorGroups.map((g) => g.floor)).toEqual([
      'Ground Floor',
      '1st Floor',
      '2nd Floor',
      'Back',
      'No Location',
    ]);
    expect(grouped.floorGroups[2]?.locations.map((l) => l.name)).toEqual([
      'Second A',
      'Second B',
    ]);
    expect(grouped.floorGroups[4]?.locations.map((l) => l.name)).toEqual(['Zeta Room']);
  });

  test('getLocationType infers expected location type labels', () => {
    expect(getLocationType({ id: 'tindahan-ni-ka-ekek', name: 'Tindahan ni Ka Ekek', category: 'food', keywords: ['Sari-sari Store'] })).toBe('Sari-sari Store');
    expect(getLocationType({ id: 'cnet-centronet', name: 'Cnet Centronet', category: 'student-services', keywords: ['Printing Services'] })).toBe('Printing Services');
    expect(getLocationType({ id: 'office-depot', name: 'Office Depot', category: 'student-services', keywords: ['Printing Services'] })).toBe('Printing Services');
    expect(
      getLocationType({
        id: 'pimentel-a1',
        name: 'A1',
        floor: '1st Floor',
        category: 'classrooms',
      })
    ).toBe('Classroom');
    expect(
      getLocationType({
        id: 'pimentel-sdl-1',
        name: 'SDL 1',
        floor: '3rd Floor',
        category: 'classrooms',
      })
    ).toBe('Classroom');
    expect(
      getLocationType({
        id: 'cict-deans-office',
        name: "CICT Dean's Office",
        floor: '3rd Floor',
        category: 'offices',
      })
    ).toBe('Office');
    expect(
      getLocationType({
        id: 'tindahan-ni-ka-ekek',
        name: 'Tindahan ni Ka Ekek',
        category: 'food',
      })
    ).toBe('Food Stall');
    expect(
      getLocationType({
        id: 'cict',
        name: 'College of Information & Communications Technology (CICT)',
        category: 'classrooms',
      })
    ).toBe('College');
  });

  test('guards clampViewBox and computeZoomViewBox against zero, negative, and NaN inputs', () => {
    const safeZoomZero = computeZoomViewBox(DEFAULT_MAP_VIEWBOX, 0);
    const safeZoomNeg = computeZoomViewBox(DEFAULT_MAP_VIEWBOX, -2);
    const safeZoomNaN = computeZoomViewBox(DEFAULT_MAP_VIEWBOX, Number.NaN);

    for (const rect of [safeZoomZero, safeZoomNeg, safeZoomNaN]) {
      expect(Number.isFinite(rect.x)).toBe(true);
      expect(Number.isFinite(rect.y)).toBe(true);
      expect(Number.isFinite(rect.width)).toBe(true);
      expect(Number.isFinite(rect.height)).toBe(true);
      expect(rect.width).toBeGreaterThan(0);
      expect(rect.height).toBeGreaterThan(0);
    }

    const clampedNaN = clampViewBox({
      x: Number.NaN,
      y: Number.NaN,
      width: Number.NaN,
      height: Number.NaN,
    });
    expect(clampedNaN).toEqual(DEFAULT_MAP_VIEWBOX);
  });

  test('focusBuildingViewBox shifts focus for overlay offsets and computePanViewBox uses uniform meet scaling', () => {
    const target = { center: { x: 520, y: 420 } };
    const centered = focusBuildingViewBox(target, 480);
    const desktopShifted = focusBuildingViewBox(target, 480, { offsetXRatio: 0.14 });
    const mobileShifted = focusBuildingViewBox(target, 480, { offsetYRatio: -0.16 });

    expect(desktopShifted.x).toBeLessThan(centered.x);
    expect(mobileShifted.y).toBeGreaterThan(centered.y);

    // On a widescreen rect (1440x700), viewBox height constrains scale, so horizontal and vertical pan use the same units/px.
    const zoomed = { x: 200, y: 200, width: 500, height: 425 };
    const panned = computePanViewBox(zoomed, -100, -100, { width: 1440, height: 700 });
    expect(panned.x - zoomed.x).toBeCloseTo(panned.y - zoomed.y, 6);
  });

  test('colleges live on CampusBuilding.colleges and remain searchable via searchCampusLocations', () => {
    const cictMatches = searchCampusLocations(CAMPUS_BUILDINGS, 'CICT');
    expect(cictMatches.some((m) => m.id === 'cict' && m.buildingId === 'pimentel-hall')).toBe(true);

    const pimentel = CAMPUS_BUILDINGS.find((b) => b.id === 'pimentel-hall');
    expect(pimentel?.colleges?.map((c) => c.id)).toEqual(['cict', 'con']);
    expect(pimentel?.colleges?.map(getCollegeShortLabel)).toEqual(['CICT', 'CON']);
    expect(getCollegeShortLabel({ id: 'lhs', name: 'Laboratory High School' })).toBe('LHS');
    expect(getCollegeShortLabel({ id: 'cpted', name: 'College of Professional Teacher Education (CPTEd)' })).toBe('CPTEd');
    expect(pimentel?.locations.some((l) => l.id === 'cict' || l.id === 'con')).toBe(false);
  });

  test('building summaries and location notes are optional and cleared in seed data', () => {
    expect(CAMPUS_BUILDINGS.length).toBeGreaterThan(0);
    expect(CAMPUS_BUILDINGS.every((b) => b.summary === '')).toBe(true);
    expect(CAMPUS_BUILDINGS.flatMap((b) => b.locations).every((l) => !l.notes)).toBe(true);
    expect(searchCampusLocations(CAMPUS_BUILDINGS, 'Pimentel').length).toBeGreaterThan(0);
  });
});
