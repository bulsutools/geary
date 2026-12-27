/**
 * One-time / reproducible OpenStreetMap Overpass fetcher & SVG projector
 * for BulSU's 5 satellite campuses.
 *
 * Usage:
 *   bun scripts/fetch-satellite-osm.ts
 *   bun scripts/fetch-satellite-osm.ts --input /path/to/cached-osm.json
 *
 * Output:
 *   src/lib/server/data/satellite-campuses.ts
 *
 * Data license: © OpenStreetMap contributors, ODbL 1.0.
 */
import { resolve } from 'node:path';

interface OsmPoint {
  lat: number;
  lon: number;
}

interface OsmElement {
  type: 'way' | 'node' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  tags?: Record<string, string>;
  geometry?: OsmPoint[];
}

interface CampusSpec {
  id: string;
  name: string;
  shortName: string;
  municipality: string;
  lat: number;
  lon: number;
  radius: number;
  sortOrder: number;
  universityWayId: number;
  roadWayIds: number[];
  roadLabels: { id: string; name: string; wayId: number; style?: 'highway'; flip?: boolean }[];
  waterWayIds: number[];
  waterLabels?: { id: string; name: string; wayId: number; flip?: boolean }[];
  gateNodes?: { nodeId: number; name: string }[];
}

const SPECS: readonly CampusSpec[] = [
  {
    id: 'sarmiento',
    name: 'Sarmiento Campus',
    shortName: 'Sarmiento',
    municipality: 'San Jose del Monte',
    lat: 14.813676,
    lon: 121.057376,
    radius: 320,
    sortOrder: 1,
    universityWayId: 754923783,
    roadWayIds: [41497306, 346661694, 346661712, 346661701],
    roadLabels: [
      { id: 'university-st', name: 'University St', wayId: 346661712 },
      { id: 'stanford-st', name: 'Stanford Street', wayId: 346661701 },
    ],
    waterWayIds: [],
    gateNodes: [{ nodeId: 8237644576, name: 'Main Gate' }],
  },
  {
    id: 'bustos',
    name: 'Bustos Campus',
    shortName: 'Bustos',
    municipality: 'Bustos',
    lat: 14.953738,
    lon: 120.910785,
    radius: 320,
    sortOrder: 2,
    universityWayId: 1039878627,
    roadWayIds: [35997083, 244780334, 347905057],
    roadLabels: [
      { id: 'cl-hilario-street', name: 'C. L. Hilario Street', wayId: 35997083, style: 'highway' },
      { id: 'l-mercado-street', name: 'L. Mercado Street', wayId: 244780334 },
    ],
    waterWayIds: [],
    gateNodes: [{ nodeId: 9575070476, name: 'Main Gate' }],
  },
  {
    id: 'meneses',
    name: 'Meneses Campus',
    shortName: 'Meneses',
    municipality: 'Bulakan',
    lat: 14.81228,
    lon: 120.880417,
    radius: 300,
    sortOrder: 3,
    universityWayId: 605589628,
    roadWayIds: [33917260, 33917399, 33917386],
    roadLabels: [
      { id: 'everlasting-street', name: 'Everlasting Street', wayId: 33917260 },
      { id: 'dama-de-noche-street', name: 'Dama De Noche Street', wayId: 33917399 },
      { id: 'daisy-street', name: 'Daisy Street', wayId: 33917386 },
    ],
    waterWayIds: [966127729, 1530304896, 1530348755],
    waterLabels: [{ id: 'guiguinto-river', name: 'Guiguinto River', wayId: 1530304896 }],
  },
  {
    id: 'hagonoy',
    name: 'Hagonoy Campus',
    shortName: 'Hagonoy',
    municipality: 'Hagonoy',
    lat: 14.865855,
    lon: 120.766584,
    radius: 380,
    sortOrder: 4,
    universityWayId: 1060413504,
    roadWayIds: [121917212, 156436558, 156436560, 156436561, 156436563, 1430132090],
    roadLabels: [
      { id: 'carillo-iba-road', name: 'Carillo-Iba Road', wayId: 121917212 },
      { id: 'iba-longos-road', name: 'Iba-Longos Road', wayId: 156436558 },
    ],
    waterWayIds: [82617565, 945343799],
    waterLabels: [{ id: 'angat-river', name: 'Angat River', wayId: 945343799 }],
  },
  {
    id: 'san-rafael',
    name: 'San Rafael Campus',
    shortName: 'San Rafael',
    municipality: 'San Rafael',
    lat: 15.013832,
    lon: 120.945533,
    radius: 360,
    sortOrder: 5,
    universityWayId: 1498122372,
    roadWayIds: [611739591, 867147396, 1210778265],
    roadLabels: [
      { id: 'plaridel-bypass-road', name: 'Plaridel Bypass Road', wayId: 867147396, style: 'highway' },
    ],
    waterWayIds: [867147398, 1565344740, 1566702009],
  },
];

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

async function queryOverpass(ql: string): Promise<{ elements: OsmElement[] }> {
  for (const url of OVERPASS_ENDPOINTS) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'GearyCampusMapFetcher/1.0',
        },
        body: 'data=' + encodeURIComponent(ql),
      });
      if (res.ok) return (await res.json()) as { elements: OsmElement[] };
    } catch {
      // try next endpoint
    }
  }
  throw new Error('Failed to fetch from Overpass endpoints.');
}

function pointInPolygon(pt: OsmPoint, poly: readonly OsmPoint[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i]!.lon;
    const yi = poly[i]!.lat;
    const xj = poly[j]!.lon;
    const yj = poly[j]!.lat;
    const intersect =
      yi > pt.lat !== yj > pt.lat && pt.lon < ((xj - xi) * (pt.lat - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function centroid(geom: readonly OsmPoint[]): OsmPoint {
  const closed =
    geom.length > 1 &&
    geom[0]!.lat === geom[geom.length - 1]!.lat &&
    geom[0]!.lon === geom[geom.length - 1]!.lon;
  const n = closed ? geom.length - 1 : geom.length;
  let lat = 0;
  let lon = 0;
  for (let i = 0; i < n; i++) {
    lat += geom[i]!.lat;
    lon += geom[i]!.lon;
  }
  return { lat: lat / n, lon: lon / n };
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function createProjector(perimeter: readonly OsmPoint[]) {
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLon = Infinity;
  let maxLon = -Infinity;
  for (const p of perimeter) {
    if (p.lat < minLat) minLat = p.lat;
    if (p.lat > maxLat) maxLat = p.lat;
    if (p.lon < minLon) minLon = p.lon;
    if (p.lon > maxLon) maxLon = p.lon;
  }
  const midLat = (minLat + maxLat) / 2;
  const midLon = (minLon + maxLon) / 2;
  const cosLat = Math.cos((midLat * Math.PI) / 180);
  const spanX = Math.max(1e-6, (maxLon - minLon) * cosLat);
  const spanY = Math.max(1e-6, maxLat - minLat);

  // Fit inside 1000x850 with comfortable margin (~110px horizontal, ~95px vertical)
  const scale = Math.min(780 / spanX, 660 / spanY);

  return (pt: OsmPoint): { x: number; y: number } => ({
    x: round1(500 + (pt.lon - midLon) * cosLat * scale),
    y: round1(425 - (pt.lat - midLat) * scale),
  });
}

function toSvgPath(points: readonly { x: number; y: number }[], close: boolean): string {
  if (points.length === 0) return '';
  const body = points.map((p, idx) => `${idx === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  return close ? `${body} Z` : body;
}

function computeLabelPlacement(
  points: readonly { x: number; y: number }[],
  inViewOnly = true,
): { x: number; y: number; rotation: number } | null {
  const visible = inViewOnly
    ? points.filter((p) => p.x >= -60 && p.x <= 1060 && p.y >= -60 && p.y <= 910)
    : points;
  const src = visible.length >= 2 ? visible : points;
  if (src.length < 2) return null;

  // Find longest visible segment near center for clean readable placement
  let bestIdx = Math.floor((src.length - 1) / 2);
  let bestScore = -Infinity;
  for (let i = 0; i < src.length - 1; i++) {
    const a = src[i]!;
    const b = src[i + 1]!;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const distFromCenter = Math.hypot(mx - 500, my - 425);
    const score = len - distFromCenter * 0.12;
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  const a = src[bestIdx]!;
  const b = src[bestIdx + 1]!;
  let angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  if (angle > 90) angle -= 180;
  if (angle < -90) angle += 180;
  return {
    x: round1((a.x + b.x) / 2),
    y: round1((a.y + b.y) / 2),
    rotation: round1(angle),
  };
}

async function loadRawData(inputPath?: string): Promise<Record<string, { elements: OsmElement[] }>> {
  if (inputPath) {
    return (await Bun.file(inputPath).json()) as Record<string, { elements: OsmElement[] }>;
  }
  const result: Record<string, { elements: OsmElement[] }> = {};
  for (const spec of SPECS) {
    const ql = `[out:json][timeout:25];
(
  way(around:${spec.radius},${spec.lat},${spec.lon});
  node(around:${spec.radius},${spec.lat},${spec.lon})["barrier"];
);
out body geom;`;
    result[spec.id] = await queryOverpass(ql);
  }
  return result;
}

async function main() {
  const inputIdx = process.argv.indexOf('--input');
  const inputPath = inputIdx >= 0 ? process.argv[inputIdx + 1] : undefined;
  const raw = await loadRawData(inputPath);

  const generated = SPECS.map((spec) => {
    const elements = raw[spec.id]?.elements ?? [];
    const uniWay = elements.find((e) => e.type === 'way' && e.id === spec.universityWayId);
    if (!uniWay?.geometry?.length) {
      throw new Error(`Missing university perimeter way ${spec.universityWayId} for ${spec.id}`);
    }
    const poly = uniWay.geometry;
    const project = createProjector(poly);

    const perimeterPts = poly.map(project);
    const perimeterPath = toSvgPath(perimeterPts.slice(0, -1), true);

    // Buildings strictly inside the campus polygon (excluding non-university amenities like police)
    const buildingWays = elements.filter(
      (e) =>
        e.type === 'way' &&
        Boolean(e.tags?.building) &&
        e.tags?.amenity !== 'police' &&
        Boolean(e.geometry?.length) &&
        pointInPolygon(centroid(e.geometry!), poly),
    );

    // Sort top-to-bottom, left-to-right for deterministic B1..Bn numbering
    const projectedBuildings = buildingWays
      .map((way) => {
        const pts = way.geometry!.map(project);
        const closed =
          pts.length > 1 &&
          pts[0]!.x === pts[pts.length - 1]!.x &&
          pts[0]!.y === pts[pts.length - 1]!.y;
        const ring = closed ? pts.slice(0, -1) : pts;
        const c = project(centroid(way.geometry!));
        const osmName = way.tags?.name?.trim() ?? '';
        return {
          osmId: way.id,
          osmName,
          svgPath: toSvgPath(ring, true),
          center: c,
        };
      })
      .sort((a, b) => a.center.y - b.center.y || a.center.x - b.center.x);

    const buildings = projectedBuildings.map((b, idx) => {
      const num = idx + 1;
      const hasName = b.osmName.length > 0;
      const slugSuffix = hasName
        ? b.osmName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
        : `building-${num}`;
      const shortLabel = hasName
        ? b.osmName.slice(0, 4).toUpperCase()
        : `B${num}`;
      return {
        id: `${spec.id}-${slugSuffix}`,
        name: hasName ? b.osmName : `${spec.shortName} Building ${num}`,
        shortLabel,
        interactive: false as const,
        svgPath: b.svgPath,
        center: b.center,
        summary: '',
        locations: [],
      };
    });

    // Internal highways/footways touching or inside the campus polygon + selected surrounding roads
    const roadIdSet = new Set(spec.roadWayIds);
    const internalRoadWays = elements.filter(
      (e) =>
        e.type === 'way' &&
        Boolean(e.tags?.highway) &&
        Boolean(e.geometry?.length) &&
        (roadIdSet.has(e.id) || e.geometry!.some((pt) => pointInPolygon(pt, poly))),
    );
    const paths = internalRoadWays
      .map((w) => toSvgPath(w.geometry!.map(project), false))
      .filter(Boolean);

    // Adjacent rivers/streams for geographic orientation
    const waterIdSet = new Set(spec.waterWayIds);
    const waterPaths = elements
      .filter((e) => e.type === 'way' && waterIdSet.has(e.id) && Boolean(e.geometry?.length))
      .map((w) => toSvgPath(w.geometry!.map(project), false))
      .filter(Boolean);

    // Labels: adjacent streets, rivers, and OSM-verified named buildings (e.g. San Rafael Auditorium)
    const labels: {
      id: string;
      name: string;
      style?: 'highway';
      placements: { x: number; y: number; rotation: number; scale?: number }[];
    }[] = [];

    for (const rl of spec.roadLabels) {
      const way = elements.find((e) => e.type === 'way' && e.id === rl.wayId);
      if (!way?.geometry) continue;
      const placement = computeLabelPlacement(way.geometry.map(project), true);
      if (!placement) continue;
      labels.push({
        id: rl.id,
        name: rl.name,
        ...(rl.style ? { style: rl.style } : {}),
        placements: [placement],
      });
    }

    for (const wl of spec.waterLabels ?? []) {
      const way = elements.find((e) => e.type === 'way' && e.id === wl.wayId);
      if (!way?.geometry) continue;
      const placement = computeLabelPlacement(way.geometry.map(project), true);
      if (!placement) continue;
      labels.push({
        id: wl.id,
        name: wl.name,
        placements: [placement],
      });
    }

    for (const b of projectedBuildings) {
      if (b.osmName) {
        labels.push({
          id: `${spec.id}-${b.osmName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-label`,
          name: b.osmName,
          placements: [{ x: b.center.x, y: b.center.y, rotation: 0 }],
        });
      }
    }

    // Gates from verified OSM barrier=gate nodes
    const gates: { name: string; x: number; y: number }[] = [];
    for (const g of spec.gateNodes ?? []) {
      const node = elements.find((e) => e.type === 'node' && e.id === g.nodeId);
      if (node && typeof node.lat === 'number' && typeof node.lon === 'number') {
        const pt = project({ lat: node.lat, lon: node.lon });
        gates.push({ name: g.name, x: pt.x, y: pt.y });
      }
    }

    console.log(
      `${spec.id}: perimeter=${poly.length}pts, buildings=${buildings.length}, paths=${paths.length}, water=${waterPaths.length}, gates=${gates.length}, labels=${labels.length}`,
    );

    return {
      id: spec.id,
      name: spec.name,
      shortName: spec.shortName,
      municipality: spec.municipality,
      latitude: spec.lat,
      longitude: spec.lon,
      sortOrder: spec.sortOrder,
      osmWayId: spec.universityWayId,
      viewBox: '0 0 1000 850',
      perimeterPath,
      paths,
      waterPaths,
      labels,
      parks: [] as { name: string; svgPath: string; center: { x: number; y: number } }[],
      gates,
      buildings,
    };
  });

  const fileContent = `// OSM-derived geographic data: © OpenStreetMap contributors, ODbL 1.0.
// https://www.openstreetmap.org/copyright
// https://opendatacommons.org/licenses/odbl/1-0/
// Generated by scripts/fetch-satellite-osm.ts — see CAMPUS-MAP-LICENSING.md for provenance.
import type { CampusBuilding, CampusGate, CampusLabel, CampusPark } from '#lib/map-types';

export interface SatelliteCampusSeed {
  id: string;
  name: string;
  shortName: string;
  municipality: string;
  latitude: number;
  longitude: number;
  sortOrder: number;
  osmWayId: number;
  viewBox: string;
  perimeterPath: string;
  paths: readonly string[];
  waterPaths: readonly string[];
  labels: readonly CampusLabel[];
  parks: readonly CampusPark[];
  gates: readonly CampusGate[];
  buildings: readonly CampusBuilding[];
}

export const SATELLITE_CAMPUSES: readonly SatelliteCampusSeed[] = ${JSON.stringify(generated, null, 2)};
`;

  const outPath = resolve(process.cwd(), 'src/lib/server/data/satellite-campuses.ts');
  await Bun.write(outPath, fileContent);
  console.log(`\nWrote ${outPath}`);
}

await main();
