import { asc, eq } from 'drizzle-orm';
import {
  CAMPUS_MAP_VIEWBOX,
  LOCATION_CATEGORY_LABELS,
  SHOW_CAMPUS_2,
  type CampusBuilding,
  type CampusCollege,
  type CampusGate,
  type CampusLocation,
  type CampusPark,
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

export async function loadMapDataset(runtimeEnv?: DbEnv, existingDb?: GearyDb): Promise<MapApiResponse> {
  const db = existingDb ?? (await getDb(runtimeEnv));

  const [configRow] = await db.select().from(mapConfig).limit(1);
  if (!configRow) {
    throw new Error('Map configuration not found in database. Run `bun run db:seed`.');
  }

  const [parkRows, gateRows, buildingRows, collegeRows, locationRows, pathRows] = await Promise.all([
    db.select().from(mapParks).orderBy(asc(mapParks.sortOrder)),
    db.select().from(mapGates).orderBy(asc(mapGates.sortOrder)),
    db.select().from(mapBuildings).orderBy(asc(mapBuildings.sortOrder)),
    db.select().from(mapColleges).orderBy(asc(mapColleges.sortOrder)),
    db.select().from(mapLocations).orderBy(asc(mapLocations.sortOrder)),
    db.select().from(mapPaths).orderBy(asc(mapPaths.sortOrder)),
  ]);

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
      ...(row.lastVerifiedAt ? { lastVerifiedAt: row.lastVerifiedAt } : {}),
      ...(row.verifiedBy ? { verifiedBy: row.verifiedBy } : {}),
      verificationStatus: row.verificationStatus,
      validUntil: row.validUntil,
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
    showCampus2: configRow.showCampus2 ?? SHOW_CAMPUS_2,
    viewBox: configRow.viewBox || CAMPUS_MAP_VIEWBOX,
    categoryLabels: LOCATION_CATEGORY_LABELS,
    perimeterPath: configRow.perimeterPath,
    paths: pathRows.filter((path) => path.campus === 'main').map((path) => path.svgPath),
    campus2Paths: pathRows.filter((path) => path.campus === 'campus2').map((path) => path.svgPath),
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
      ...(loc.lastVerifiedAt ? { lastVerifiedAt: loc.lastVerifiedAt } : {}),
      ...(loc.verifiedBy ? { verifiedBy: loc.verifiedBy } : {}),
      verificationStatus: loc.verificationStatus,
      validUntil: loc.validUntil,
      ...(loc.phone ? { phone: loc.phone } : {}),
      ...(emails.length > 0 ? { emails } : {}),
      ...(links.length > 0 ? { links } : {}),
    };
  });

  return hydrateBuilding(row, colleges, locations);
}
