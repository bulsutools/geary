import { asc, eq, inArray } from 'drizzle-orm';
import {
  CAMPUS_MAP_VIEWBOX,
  LOCATION_CATEGORY_LABELS,
  SHOW_CAMPUS_2,
  type CampusBuilding,
  type CampusCollege,
  type CampusGate,
  type CampusLocation,
  type CampusPark,
  type CampusSummary,
  type LocationCategory,
  type MapApiResponse,
} from '#lib/map-types';
import { getDb, type DbEnv, type GearyDb } from '#lib/server/db';
import {
  mapBuildings,
  mapColleges,
  mapConfig,
  mapGates,
  mapLocations,
  mapParks,
  mapPaths,
} from '#lib/server/db/schema';

export class CampusNotFoundError extends Error {
  readonly campusId: string;
  constructor(campusId: string) {
    super(`Campus not found: ${campusId}`);
    this.name = 'CampusNotFoundError';
    this.campusId = campusId;
  }
}

function normalizeCampusId(id: string): string {
  return id === 'default' || !id ? 'main' : id;
}

function campusMatchValues(campusId: string): string[] {
  return campusId === 'main' ? ['main', 'default'] : [campusId];
}

function toCampusSummary(row: typeof mapConfig.$inferSelect): CampusSummary {
  const id = normalizeCampusId(row.id);
  return {
    id,
    name: row.name || 'Main Campus',
    shortName: row.shortName || 'Main',
    municipality: row.municipality || 'Malolos',
    latitude: row.latitude ?? null,
    longitude: row.longitude ?? null,
    isPublished: row.isPublished !== false,
  };
}

function parseStringArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

function stripPrefix(compositeId: string, buildingId: string): string {
  const prefix = `${buildingId}::`;
  return compositeId.startsWith(prefix) ? compositeId.slice(prefix.length) : compositeId;
}

function hydrateBuilding(
  row: typeof mapBuildings.$inferSelect,
  colleges: CampusCollege[],
  locations: CampusLocation[],
): CampusBuilding {
  return {
    id: row.id,
    campusId: normalizeCampusId(row.campusId),
    name: row.name,
    shortLabel: row.shortLabel,
    ...(row.interactive ? {} : { interactive: false }),
    ...(row.floors !== null ? { floors: row.floors } : {}),
    svgPath: row.svgPath,
    center: { x: row.centerX, y: row.centerY },
    summary: row.summary,
    ...(colleges.length > 0 ? { colleges } : {}),
    locations,
  };
}

export async function resolveBuildingCampusId(
  buildingId: string,
  runtimeEnv?: DbEnv,
  existingDb?: GearyDb,
): Promise<string | null> {
  const db = existingDb ?? (await getDb(runtimeEnv));
  const [row] = await db
    .select({ campusId: mapBuildings.campusId })
    .from(mapBuildings)
    .where(eq(mapBuildings.id, buildingId))
    .limit(1);
  return row ? normalizeCampusId(row.campusId) : null;
}

export async function loadMapDataset(
  runtimeEnv?: DbEnv,
  existingDb?: GearyDb,
  campusId = 'main',
  options?: { includeUnpublished?: boolean },
): Promise<MapApiResponse> {
  const db = existingDb ?? (await getDb(runtimeEnv));
  const targetId = normalizeCampusId(campusId.trim());

  const configRows = await db
    .select()
    .from(mapConfig)
    .orderBy(asc(mapConfig.sortOrder), asc(mapConfig.id));

  if (configRows.length === 0) {
    throw new Error('Map configuration not found in database. Run `bun run db:seed`.');
  }

  const visibleConfigs = options?.includeUnpublished
    ? configRows
    : configRows.filter((row) => row.isPublished !== false);
  const campuses = visibleConfigs.map(toCampusSummary);

  const configRow = visibleConfigs.find((row) => normalizeCampusId(row.id) === targetId);
  if (!configRow) {
    throw new CampusNotFoundError(targetId);
  }

  const matchIds = campusMatchValues(targetId);
  const [parkRows, gateRows, buildingRows, pathRows] = await Promise.all([
    db.select().from(mapParks).where(inArray(mapParks.campusId, matchIds)).orderBy(asc(mapParks.sortOrder)),
    db.select().from(mapGates).where(inArray(mapGates.campusId, matchIds)).orderBy(asc(mapGates.sortOrder)),
    db.select().from(mapBuildings).where(inArray(mapBuildings.campusId, matchIds)).orderBy(asc(mapBuildings.sortOrder)),
    db.select().from(mapPaths).where(inArray(mapPaths.campusId, matchIds)).orderBy(asc(mapPaths.sortOrder)),
  ]);

  const buildingIds = buildingRows.map((b) => b.id);
  const [collegeRows, locationRows] =
    buildingIds.length > 0
      ? await Promise.all([
          db.select().from(mapColleges).where(inArray(mapColleges.buildingId, buildingIds)).orderBy(asc(mapColleges.sortOrder)),
          db.select().from(mapLocations).where(inArray(mapLocations.buildingId, buildingIds)).orderBy(asc(mapLocations.sortOrder)),
        ])
      : [[], []];

  const collegesByBuilding = new Map<string, CampusCollege[]>();
  for (const row of collegeRows) {
    const keywords = parseStringArray(row.keywordsJson);
    const list = collegesByBuilding.get(row.buildingId) ?? [];
    list.push({
      id: stripPrefix(row.id, row.buildingId),
      name: row.name,
      ...(keywords.length > 0 ? { keywords } : {}),
    });
    collegesByBuilding.set(row.buildingId, list);
  }

  const locationsByBuilding = new Map<string, CampusLocation[]>();
  for (const row of locationRows) {
    const keywords = parseStringArray(row.keywordsJson);
    const emails = parseStringArray(row.emailsJson);
    const links = (() => {
      try { const v = JSON.parse(row.linksJson); return Array.isArray(v) ? v : []; } catch { return []; }
    })() as { kind?: string; label: string; url: string }[];
    const list = locationsByBuilding.get(row.buildingId) ?? [];
    list.push({
      id: stripPrefix(row.id, row.buildingId),
      name: row.name,
      ...(row.floor ? { floor: row.floor } : {}),
      category: row.category as LocationCategory,
      ...(keywords.length > 0 ? { keywords } : {}),
      ...(row.notes ? { notes: row.notes } : {}),
      ...(row.articleSlug ? { articleSlug: row.articleSlug } : {}),
      ...(row.phone ? { phone: row.phone } : {}),
      ...(emails.length > 0 ? { emails } : {}),
      ...(links.length > 0 ? { links } : {}),
    });
    locationsByBuilding.set(row.buildingId, list);
  }

  const parks: CampusPark[] = parkRows.map((row) => ({
    id: row.id,
    name: row.name,
    svgPath: row.svgPath,
    center: { x: row.centerX, y: row.centerY },
  }));

  const gates: CampusGate[] = gateRows.map((row) => ({
    id: row.id,
    name: row.name,
    x: row.x,
    y: row.y,
    ...(row.kind === 'building-entrance' ? { kind: 'building-entrance' as const } : {}),
  }));

  const buildings: CampusBuilding[] = buildingRows.map((row) =>
    hydrateBuilding(
      row,
      collegesByBuilding.get(row.id) ?? [],
      locationsByBuilding.get(row.id) ?? [],
    ),
  );

  return {
    campus: toCampusSummary(configRow),
    campuses,
    showCampus2: configRow.showCampus2 ?? (targetId === 'main' ? SHOW_CAMPUS_2 : false),
    viewBox: configRow.viewBox || (targetId === 'main' ? CAMPUS_MAP_VIEWBOX : '0 0 1000 850'),
    categoryLabels: LOCATION_CATEGORY_LABELS,
    perimeterPath: configRow.perimeterPath,
    paths: pathRows.filter((path) => path.campus === 'main').map((path) => path.svgPath),
    campus2Paths: pathRows.filter((path) => path.campus === 'campus2').map((path) => path.svgPath),
    waterPaths: parseStringArray(configRow.waterPathsJson ?? '[]'),
    labels: JSON.parse(configRow.labelsJson),
    parks,
    gates,
    buildings,
  };
}

export async function loadBuildingById(
  id: string,
  runtimeEnv?: DbEnv,
): Promise<CampusBuilding | null> {
  const db = await getDb(runtimeEnv);

  const [row] = await db.select().from(mapBuildings).where(eq(mapBuildings.id, id)).limit(1);
  if (!row) {
    return null;
  }

  const [collegeRows, locationRows] = await Promise.all([
    db.select().from(mapColleges).where(eq(mapColleges.buildingId, id)).orderBy(asc(mapColleges.sortOrder)),
    db.select().from(mapLocations).where(eq(mapLocations.buildingId, id)).orderBy(asc(mapLocations.sortOrder)),
  ]);

  const colleges: CampusCollege[] = collegeRows.map((c) => {
    const keywords = parseStringArray(c.keywordsJson);
    return {
      id: stripPrefix(c.id, id),
      name: c.name,
      ...(keywords.length > 0 ? { keywords } : {}),
    };
  });

  const locations: CampusLocation[] = locationRows.map((loc) => {
    const keywords = parseStringArray(loc.keywordsJson);
    const emails = parseStringArray(loc.emailsJson);
    const links = (() => {
      try { const v = JSON.parse(loc.linksJson); return Array.isArray(v) ? v : []; } catch { return []; }
    })() as { kind?: string; label: string; url: string }[];
    return {
      id: stripPrefix(loc.id, id),
      name: loc.name,
      ...(loc.floor ? { floor: loc.floor } : {}),
      category: loc.category as LocationCategory,
      ...(keywords.length > 0 ? { keywords } : {}),
      ...(loc.notes ? { notes: loc.notes } : {}),
      ...(loc.articleSlug ? { articleSlug: loc.articleSlug } : {}),
      ...(loc.phone ? { phone: loc.phone } : {}),
      ...(emails.length > 0 ? { emails } : {}),
      ...(links.length > 0 ? { links } : {}),
    };
  });

  return hydrateBuilding(row, colleges, locations);
}
