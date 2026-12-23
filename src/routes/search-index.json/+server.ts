import { structuredCollection } from '#lib/directory-collections';
import type { RequestHandler } from './$types';
import { CALENDAR_CATEGORY_MAP } from '#lib/calendar-types';
import { getDocumentCategoryMeta } from '#lib/documents';
import { LOCATION_CATEGORY_LABELS } from '#lib/map-types';
import { getLocationTypeLabel, type UnifiedSearchItem } from '#lib/search';
import { LONG_CACHE_HEADERS } from '#lib/server/cache';
import { getDb } from '#lib/server/db';
import { logServerError } from '#lib/server/log';
import { loadSearchIndex } from '#lib/server/repositories/articles';
import { loadCalendarDataset } from '#lib/server/repositories/calendar';
import { loadMapDataset } from '#lib/server/repositories/map';
import { loadAllDocumentsFromDb } from '#lib/server/repositories/documents';
import { loadAllDirectoriesFromDb } from '#lib/server/repositories/directories';

export const GET: RequestHandler = async ({ platform, url }) => {
  try {
    const db = await getDb(platform?.env);
    const [articleItems, calendarDataset, mapDataset, allDocuments, allDirectories] = await Promise.all([
      loadSearchIndex(platform?.env, db),
      loadCalendarDataset(platform?.env, false, db),
      loadMapDataset(platform?.env, db),
      loadAllDocumentsFromDb(platform?.env, db),
      loadAllDirectoriesFromDb(platform?.env, false, db),
    ]);

  const documents: UnifiedSearchItem[] = allDocuments.map((doc) => ({
    slug: doc.slug,
    kind: 'document',
    typeLabel: 'Document',
    title: doc.name,
    preview: doc.shortDescription,
    href: `/documents/${doc.slug}`,
    categoryLabel: getDocumentCategoryMeta(doc.category).title,
    headings: [
      ...doc.aliases,
      ...(doc.issuingOffice ? [doc.issuingOffice.name] : []),
    ],
  }));

  const articles: UnifiedSearchItem[] = articleItems.map((item) => ({
    slug: item.slug,
    kind: 'article',
    typeLabel: 'Student Guide',
    title: item.title,
    preview: item.preview,
    href: `/guides/${item.slug}`,
    categoryLabel: item.categoryLabel,
    headings: item.headings,
  }));

  const events: UnifiedSearchItem[] = calendarDataset.events.map((event) => {
    const categoryLabel = CALENDAR_CATEGORY_MAP[event.category].label;
    return {
      slug: `calendar-${event.id}`,
      kind: 'event',
      typeLabel: 'Event',
      title: event.title,
      preview: `${event.monthLabel} ${event.dateText} · ${categoryLabel}`,
      href: `/calendar?${new URLSearchParams({ month: event.month, event: event.id })}`,
      categoryLabel,
      headings: [event.monthLabel, event.dateText, categoryLabel, calendarDataset.meta.academicYear],
    };
  });

  const locations: UnifiedSearchItem[] = mapDataset.buildings
    .filter((building) => building.interactive !== false)
    .flatMap((building) => {
      const buildingEntry: UnifiedSearchItem = {
        slug: `map-${building.id}`,
        kind: 'location',
        typeLabel: 'Building',
        title: building.name,
        preview: building.summary,
        href: `/map?${new URLSearchParams({ building: building.id })}`,
        categoryLabel: 'Building',
        headings: [building.shortLabel],
      };

      const collegeEntries: UnifiedSearchItem[] = (building.colleges ?? []).map((college) => ({
        slug: `map-${building.id}-${college.id}`,
        kind: 'location',
        typeLabel: 'College',
        title: college.name,
        preview: `Located in ${building.name}`,
        href: `/map?${new URLSearchParams({ building: building.id, location: college.id })}`,
        categoryLabel: 'College',
        headings: [building.name, building.shortLabel, ...(college.keywords ?? [])],
      }));

      const locationEntries: UnifiedSearchItem[] = building.locations.map((location) => {
        const typeLabel = getLocationTypeLabel(location);
        const categoryLabel = LOCATION_CATEGORY_LABELS[location.category];
        const floorText = location.floor ? ` · ${location.floor}` : '';
        const notesText = location.notes ? ` — ${location.notes}` : '';
        return {
          slug: `map-${building.id}-${location.id}`,
          kind: 'location',
          typeLabel,
          title: location.name,
          preview: `${building.name}${floorText}${notesText}`,
          href: `/map?${new URLSearchParams({ building: building.id, location: location.id })}`,
          categoryLabel,
          headings: [
            building.name,
            building.shortLabel,
            ...(location.keywords ?? []),
          ],
        };
      });

      return [buildingEntry, ...collegeEntries, ...locationEntries];
    });

  const parks: UnifiedSearchItem[] = mapDataset.parks.map((park) => ({
    slug: `map-park-${park.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    kind: 'location',
    typeLabel: 'Park',
    title: park.name,
    preview: 'Campus park & open area',
    href: park.name.toLowerCase().includes('lover') ? '/map?area=lovers-lane' : '/map',
    categoryLabel: 'Park',
    headings: ['park', 'grounds', 'campus area'],
  }));

  const directories: UnifiedSearchItem[] = allDirectories.flatMap((dir) => {
    const collectionItem: UnifiedSearchItem = {
      slug: dir.slug,
      kind: 'directory',
      typeLabel: 'Directory',
      title: dir.title,
      preview: dir.description,
      href: `/directories/${dir.slug}`,
      categoryLabel: 'Directory',
      headings: ['directory', 'organizations'],
    };
    const recordItems: UnifiedSearchItem[] =
      structuredCollection(dir.slug) ? [] : 'isCustom' in dir
        ? dir.records.map((rec) => ({
            slug: `${dir.slug}-${rec.id}`,
            kind: 'directory',
            typeLabel: 'Directory',
            title: rec.name,
            preview: [rec.category, rec.details].filter(Boolean).join(' · ') || dir.title,
            href: `/directories/${dir.slug}?q=${encodeURIComponent(rec.name)}`,
            categoryLabel: dir.title,
            headings: [...(rec.category ? [rec.category] : []), ...rec.aliases],
          }))
        : dir.slug === 'student-organizations'
        ? dir.records.map((rec) => ({
            slug: `${dir.slug}-${rec.id}`,
            kind: 'directory',
            typeLabel: 'Directory',
            title: rec.acronym ? `${rec.name} (${rec.acronym})` : rec.name,
            preview:
              rec.scope === 'university-wide'
                ? `University-wide${rec.category ? ` · ${rec.category}` : ''}`
                : rec.college
                  ? `${rec.college.abbr} · ${rec.college.name}`
                  : 'Student organization',
            href: `/directories/${dir.slug}?q=${encodeURIComponent(rec.acronym || rec.name)}`,
            categoryLabel: dir.title,
            headings: [
              ...(rec.acronym ? [rec.acronym] : []),
              ...(rec.category ? [rec.category] : []),
              ...(rec.college ? [rec.college.abbr, rec.college.name] : []),
              ...rec.aliases,
            ],
          }))
        : dir.slug === 'bulsu-programs-ay-2027-2028'
          ? dir.records.map((rec) => ({
              slug: `${dir.slug}-${rec.id}`,
              kind: 'directory',
              typeLabel: 'Directory',
              title: rec.name,
              preview: `${rec.campus}${rec.college ? ` · ${rec.college.abbr}` : ''} · ${rec.examType === 'board' ? 'Board' : 'Non-Board'} (${rec.minGwa})`,
              href: `/directories/${dir.slug}?q=${encodeURIComponent(rec.name)}`,
              categoryLabel: dir.title,
              headings: [
                rec.campus,
                ...(rec.college ? [rec.college.abbr, rec.college.name] : []),
                ...rec.aliases,
              ],
            }))
          : dir.records.map((rec) => ({
              slug: `${dir.slug}-${rec.id}`,
              kind: 'directory',
              typeLabel: 'Directory',
              title: `${rec.name} (${rec.campus})`,
              preview: `${rec.location}${rec.phone ? ` · ${rec.phone}` : ''}`,
              href: `/directories/${dir.slug}?q=${encodeURIComponent(rec.name)}`,
              categoryLabel: dir.title,
              headings: [
                rec.campus,
                rec.location,
                ...rec.emails,
                ...(rec.phone ? [rec.phone] : []),
                ...rec.aliases,
              ],
            }));
    return [collectionItem, ...recordItems];
  });

  const items: UnifiedSearchItem[] = [...documents, ...directories, ...articles, ...events, ...locations, ...parks];

  return new Response(JSON.stringify(items), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      ...LONG_CACHE_HEADERS,
    },
  });
  } catch (err) {
    logServerError(err, { scope: 'search-index.GET', route: url.pathname });
    return new Response(JSON.stringify({ error: 'Search index temporarily unavailable' }), {
      status: 503,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'retry-after': '30',
        'cache-control': 'no-store',
      },
    });
  }
};
