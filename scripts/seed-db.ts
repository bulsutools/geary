import { backfillCanonicalReferences } from '../src/lib/server/directories/backfill';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { eq, inArray } from 'drizzle-orm';
import { getDb } from '../src/lib/server/db';
import {
  articles,
  seedState,
  calendarEvents,
  calendarMeta,
  mapBuildings,
  mapColleges,
  mapConfig,
  mapGates,
  mapLocations,
  mapParks,
} from '../src/lib/server/db/schema';
import {
  ACADEMIC_CALENDAR_EVENTS,
  ACADEMIC_CALENDAR_META,
} from '../src/lib/server/data/academic-calendar';
import {
  CAMPUS_2_PATHS,
  CAMPUS_BUILDINGS,
  CAMPUS_GATES,
  CAMPUS_MAP_VIEWBOX,
  CAMPUS_PARKS,
  CAMPUS_PATHS,
  CAMPUS_PERIMETER_PATH,
  SHOW_CAMPUS_2,
} from '../src/lib/server/data/campus-map';
import { SATELLITE_CAMPUSES } from '../src/lib/server/data/satellite-campuses';
import { ensureDirectoriesSeeded } from '../src/lib/server/repositories/directories';
import { ensureDocumentsSeeded } from '../src/lib/server/repositories/documents';
import { loadArticlesFromRawMap } from '../src/lib/server/markdown';

function collectMarkdownFiles(dir: string, rawMap: Record<string, string> = {}): Record<string, string> {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      collectMarkdownFiles(fullPath, rawMap);
    } else if (entry.name.endsWith('.md')) {
      rawMap[fullPath] = readFileSync(fullPath, 'utf-8');
    }
  }
  return rawMap;
}

export async function seedDatabase(url?: string, authToken?: string) {
  const db = await getDb({
    TURSO_DATABASE_URL: url ?? process.env.TURSO_DATABASE_URL ?? 'file:local.db',
    TURSO_AUTH_TOKEN: authToken ?? process.env.TURSO_AUTH_TOKEN,
  });

  // An initialized calendar belongs to its editors, including deleted events.
  await db.transaction(async (tx) => {
    const [existingCalendar] = await tx.select({ id: calendarMeta.id }).from(calendarMeta).limit(1);
    if (existingCalendar) return;

    await tx.insert(calendarMeta).values({
      id: 'ay-2026-2027',
      academicYear: ACADEMIC_CALENDAR_META.academicYear,
      sourceLabel: ACADEMIC_CALENDAR_META.sourceLabel,
      sourceUrl: ACADEMIC_CALENDAR_META.sourceUrl,
      presidentialNote: ACADEMIC_CALENDAR_META.presidentialNote,
    });

    await tx.insert(calendarEvents).values(
      ACADEMIC_CALENDAR_EVENTS.map((event, index) => ({
        id: event.id,
        month: event.month,
        monthLabel: event.monthLabel,
        dateText: event.dateText,
        title: event.title,
        category: event.category,
        subjectToPresidentialChange: Boolean(event.subjectToPresidentialChange),
        sortOrder: index,
      })),
    ).onConflictDoNothing();
  });

  await db.transaction(async (tx) => {
    const existingConfigs = await tx.select({ id: mapConfig.id }).from(mapConfig);
    const existingIds = new Set(existingConfigs.map((r) => r.id));

    if (!existingIds.has('main') && !existingIds.has('default')) {
      await tx.insert(mapConfig).values({
        id: 'main',
        name: 'Main Campus',
        shortName: 'Main',
        municipality: 'Malolos',
        latitude: 14.858,
        longitude: 120.8139,
        sortOrder: 0,
        isPublished: true,
        showCampus2: SHOW_CAMPUS_2,
        viewBox: CAMPUS_MAP_VIEWBOX,
        perimeterPath: CAMPUS_PERIMETER_PATH,
        labelsJson: JSON.stringify([
          {id: "lovers-lane", name: "Lover's Lane", placements: [{x: 239.4, y: 519.2, rotation: -42}]},
          {id: "mojon-diversion-road", name: "Mojon Diversion Road", placements: [{x: 225.9, y: 294.1, rotation: -43.6}, {x: 686.3, y: -135.3, rotation: -43, campus2: true}]},
          {id: "macarthur-highway", name: "MacArthur Highway", style: "highway", placements: [{x: 64, y: 674, rotation: 52}]},
        ]),
        waterPathsJson: '[]',
        pathsJson: JSON.stringify(CAMPUS_PATHS),
        campus2PathsJson: JSON.stringify(CAMPUS_2_PATHS),
      });

      if (CAMPUS_PARKS.length > 0) {
        await tx.insert(mapParks).values(
          CAMPUS_PARKS.map((park, index) => ({
            campusId: 'main',
            name: park.name,
            svgPath: park.svgPath,
            centerX: park.center.x,
            centerY: park.center.y,
            sortOrder: index,
          })),
        );
      }

      if (CAMPUS_GATES.length > 0) {
        await tx.insert(mapGates).values(
          CAMPUS_GATES.map((gate, index) => ({
            campusId: 'main',
            name: gate.name,
            x: gate.x,
            y: gate.y,
            kind: gate.kind ?? 'gate',
            sortOrder: index,
          })),
        );
      }

      if (CAMPUS_BUILDINGS.length > 0) {
        await tx.insert(mapBuildings).values(
          CAMPUS_BUILDINGS.map((building, index) => ({
            id: building.id,
            campusId: 'main',
            name: building.name,
            shortLabel: building.shortLabel,
            interactive: building.interactive !== false,
            floors: building.floors ?? null,
            svgPath: building.svgPath,
            centerX: building.center.x,
            centerY: building.center.y,
            summary: building.summary,
            sortOrder: index,
          })),
        );
      }

      const collegeRows = CAMPUS_BUILDINGS.flatMap((building) =>
        (building.colleges ?? []).map((college, index) => ({
          id: `${building.id}::${college.id}`,
          buildingId: building.id,
          name: college.name,
          keywordsJson: JSON.stringify(college.keywords ?? []),
          sortOrder: index,
        })),
      );
      if (collegeRows.length > 0) {
        await tx.insert(mapColleges).values(collegeRows);
      }

      const locationRows = CAMPUS_BUILDINGS.flatMap((building) =>
        building.locations.map((location, index) => ({
          id: `${building.id}::${location.id}`,
          buildingId: building.id,
          name: location.name,
          floor: location.floor ?? null,
          category: location.category,
          keywordsJson: JSON.stringify(location.keywords ?? []),
          notes: location.notes ?? null,
          articleSlug: location.articleSlug ?? null,
          sortOrder: index,
        })),
      );
      if (locationRows.length > 0) {
        await tx.insert(mapLocations).values(locationRows);
      }
    }

    for (const sat of SATELLITE_CAMPUSES) {
      if (existingIds.has(sat.id)) continue;
      await tx.insert(mapConfig).values({
        id: sat.id,
        name: sat.name,
        shortName: sat.shortName,
        municipality: sat.municipality,
        latitude: sat.latitude,
        longitude: sat.longitude,
        sortOrder: sat.sortOrder,
        isPublished: true,
        showCampus2: false,
        viewBox: sat.viewBox,
        perimeterPath: sat.perimeterPath,
        labelsJson: JSON.stringify(sat.labels),
        waterPathsJson: JSON.stringify(sat.waterPaths),
        pathsJson: JSON.stringify(sat.paths),
        campus2PathsJson: '[]',
      }).onConflictDoNothing();

      if (sat.parks.length > 0) {
        const existingParks = await tx.select({ id: mapParks.id }).from(mapParks).where(inArray(mapParks.campusId, [sat.id])).limit(1);
        if (existingParks.length === 0) {
          await tx.insert(mapParks).values(
            sat.parks.map((park, index) => ({
              campusId: sat.id,
              name: park.name,
              svgPath: park.svgPath,
              centerX: park.center.x,
              centerY: park.center.y,
              sortOrder: index,
            })),
          );
        }
      }

      if (sat.gates.length > 0) {
        const existingGates = await tx.select({ id: mapGates.id }).from(mapGates).where(inArray(mapGates.campusId, [sat.id])).limit(1);
        if (existingGates.length === 0) {
          await tx.insert(mapGates).values(
            sat.gates.map((gate, index) => ({
              campusId: sat.id,
              name: gate.name,
              x: gate.x,
              y: gate.y,
              kind: gate.kind ?? 'gate',
              sortOrder: index,
            })),
          );
        }
      }

      if (sat.buildings.length > 0) {
        await tx.insert(mapBuildings).values(
          sat.buildings.map((building, index) => ({
            id: building.id,
            campusId: sat.id,
            name: building.name,
            shortLabel: building.shortLabel,
            interactive: building.interactive !== false,
            floors: building.floors ?? null,
            svgPath: building.svgPath,
            centerX: building.center.x,
            centerY: building.center.y,
            summary: building.summary,
            sortOrder: index,
          })),
        ).onConflictDoNothing();

        const locationRows = sat.buildings.flatMap((building) =>
          building.locations.map((loc, index) => ({
            id: loc.id,
            buildingId: building.id,
            name: loc.name,
            floor: loc.floor ?? null,
            category: loc.category,
            keywordsJson: JSON.stringify(loc.keywords ?? []),
            notes: loc.notes ?? null,
            articleSlug: loc.articleSlug ?? null,
            phone: loc.phone ?? null,
            emailsJson: JSON.stringify(loc.emails ?? []),
            linksJson: JSON.stringify(loc.links ?? []),
            sortOrder: index,
          })),
        );
        if (locationRows.length > 0) {
          await tx.insert(mapLocations).values(locationRows).onConflictDoNothing();
        }
      }
    }
  });

  const parsedArticles = loadArticlesFromRawMap(
    collectMarkdownFiles(resolve(process.cwd(), 'src/content/articles')),
  );
  await db.transaction(async (tx) => {
    const [initialized] = await tx.select().from(seedState).where(eq(seedState.id, 'guide-seed'));
    if (initialized) return;
    const [existing] = await tx.select({ slug: articles.slug }).from(articles).limit(1);
    if (!existing) {
      if (parsedArticles.length > 0) {
        await tx.insert(articles).values(
          parsedArticles.map((article) => ({
            slug: article.slug,
            title: article.data.title,
            category: article.data.category,
            categoryIcon: article.data.categoryIcon ?? null,
            updatedDate: article.data.updatedDate.toISOString(),
            source: article.data.source ?? null,
            sourceUrl: article.data.sourceUrl ?? null,
            sourcesJson: article.data.sources ? JSON.stringify(article.data.sources) : null,
            body: article.body,
            html: article.html,
            headingsJson: JSON.stringify(article.headings),
            preview: article.preview,
          })),
        );
      }

    }
    await tx.insert(seedState).values({ id: 'guide-seed' });
  });

  await ensureDocumentsSeeded(db);
  await ensureDirectoriesSeeded(db);
  await backfillCanonicalReferences({ TURSO_DATABASE_URL: url ?? process.env.TURSO_DATABASE_URL ?? 'file:local.db', TURSO_AUTH_TOKEN: authToken ?? process.env.TURSO_AUTH_TOKEN });
  const { rebuildAcreIndex } = await import('../src/lib/server/directories/acre');
  await rebuildAcreIndex({ TURSO_DATABASE_URL: url ?? process.env.TURSO_DATABASE_URL ?? 'file:local.db', TURSO_AUTH_TOKEN: authToken ?? process.env.TURSO_AUTH_TOKEN });

  return {
    articles: parsedArticles.length,
    events: ACADEMIC_CALENDAR_EVENTS.length,
    buildings: CAMPUS_BUILDINGS.length,
    colleges: CAMPUS_BUILDINGS.reduce((count, building) => count + (building.colleges?.length ?? 0), 0),
    locations: CAMPUS_BUILDINGS.reduce((count, building) => count + building.locations.length, 0),
  };
}

if (import.meta.main) {
  const counts = await seedDatabase();
  console.log(
    `Seeded Turso/libSQL: ${counts.articles} articles, ${counts.events} calendar events, ${counts.buildings} buildings, ${counts.colleges} colleges, ${counts.locations} locations.`,
  );
}
