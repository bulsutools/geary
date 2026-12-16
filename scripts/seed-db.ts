import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { getDb } from '../src/lib/server/db';
import {
  articles,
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

  // Clear existing rows in dependency order so re-seeding is idempotent.
  await db.delete(articles);
  await db.delete(mapLocations);
  await db.delete(mapColleges);
  await db.delete(mapBuildings);
  await db.delete(mapParks);
  await db.delete(mapGates);
  await db.delete(mapConfig);
  await db.delete(calendarEvents);
  await db.delete(calendarMeta);

  await db.insert(calendarMeta).values({
    id: 'ay-2026-2027',
    academicYear: ACADEMIC_CALENDAR_META.academicYear,
    sourceLabel: ACADEMIC_CALENDAR_META.sourceLabel,
    sourceUrl: ACADEMIC_CALENDAR_META.sourceUrl,
    presidentialNote: ACADEMIC_CALENDAR_META.presidentialNote,
  });

  if (ACADEMIC_CALENDAR_EVENTS.length > 0) {
    await db.insert(calendarEvents).values(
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
    );
  }

  await db.insert(mapConfig).values({
    id: 'default',
    showCampus2: SHOW_CAMPUS_2,
    viewBox: CAMPUS_MAP_VIEWBOX,
    perimeterPath: CAMPUS_PERIMETER_PATH,
    pathsJson: JSON.stringify(CAMPUS_PATHS),
    campus2PathsJson: JSON.stringify(CAMPUS_2_PATHS),
  });

  if (CAMPUS_PARKS.length > 0) {
    await db.insert(mapParks).values(
      CAMPUS_PARKS.map((park, index) => ({
        name: park.name,
        svgPath: park.svgPath,
        centerX: park.center.x,
        centerY: park.center.y,
        sortOrder: index,
      })),
    );
  }

  if (CAMPUS_GATES.length > 0) {
    await db.insert(mapGates).values(
      CAMPUS_GATES.map((gate, index) => ({
        name: gate.name,
        x: gate.x,
        y: gate.y,
        sortOrder: index,
      })),
    );
  }

  if (CAMPUS_BUILDINGS.length > 0) {
    await db.insert(mapBuildings).values(
      CAMPUS_BUILDINGS.map((building, index) => ({
        id: building.id,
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
    await db.insert(mapColleges).values(collegeRows);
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
    await db.insert(mapLocations).values(locationRows);
  }

  const parsedArticles = loadArticlesFromRawMap(
    collectMarkdownFiles(resolve(process.cwd(), 'src/content/articles')),
  );
  if (parsedArticles.length > 0) {
    await db.insert(articles).values(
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

  return {
    articles: parsedArticles.length,
    events: ACADEMIC_CALENDAR_EVENTS.length,
    buildings: CAMPUS_BUILDINGS.length,
    colleges: collegeRows.length,
    locations: locationRows.length,
  };
}

if (import.meta.main) {
  const counts = await seedDatabase();
  console.log(
    `Seeded Turso/libSQL: ${counts.articles} articles, ${counts.events} calendar events, ${counts.buildings} buildings, ${counts.colleges} colleges, ${counts.locations} locations.`,
  );
}
