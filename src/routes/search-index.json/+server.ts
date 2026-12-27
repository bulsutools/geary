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
      headings: [calendarDataset.meta.academicYear],
    };
  });

    const allMapDatasets = [
      mapDataset,
      ...(await Promise.all(
        mapDataset.campuses
          .filter((campus) => campus.id !== mapDataset.campus.id)
          .map((campus) => loadMapDataset(platform?.env, db, campus.id)),
      )),
    ];

  const campuses: UnifiedSearchItem[] = mapDataset.campuses
    .filter((campus) => campus.id !== mapDataset.campus.id)
    .map((campus) => ({
      slug: `map-campus-${campus.id}`,
      kind: 'location',
      typeLabel: 'Campus',
      title: campus.name,
      preview: campus.municipality ? `BulSU satellite campus · ${campus.municipality}` : 'BulSU satellite campus',
      href: `/map?${new URLSearchParams({ campus: campus.id })}`,
      categoryLabel: 'Campus',
      headings: [campus.shortName, campus.municipality, 'campus', 'satellite'].filter(Boolean),
    }));

  const locations: UnifiedSearchItem[] = allMapDatasets.flatMap((ds) => {
    const isMain = ds.campus.id === 'main';
    const campusParams: Record<string, string> = isMain ? {} : { campus: ds.campus.id };
    const campusTag = isMain ? '' : `${ds.campus.shortName} Campus · `;
    const { municipality, shortName } = ds.campus;
    const campusKeywords = isMain || !municipality || municipality === shortName ? [] : [municipality];

    return ds.buildings
      .filter((building) => building.interactive !== false)
      .flatMap((building) => {
        // Search already matches the building name in the title or preview.
        const buildingKeywords = building.shortLabel === building.name
          ? campusKeywords
          : [building.shortLabel, ...campusKeywords];
        const buildingEntry: UnifiedSearchItem = {
          slug: `map-${building.id}`,
          kind: 'location',
          typeLabel: 'Building',
          title: building.name,
          preview: isMain ? building.summary : `${ds.campus.name}${building.summary ? ` · ${building.summary}` : ''}`,
          href: `/map?${new URLSearchParams({ ...campusParams, building: building.id })}`,
          categoryLabel: isMain ? 'Building' : ds.campus.name,
          headings: buildingKeywords,
        };

        const collegeEntries: UnifiedSearchItem[] = (building.colleges ?? []).map((college) => ({
          slug: `map-${building.id}-${college.id}`,
          kind: 'location',
          typeLabel: 'College',
          title: college.name,
          preview: `${campusTag}Located in ${building.name}`,
          href: `/map?${new URLSearchParams({ ...campusParams, building: building.id, location: college.id })}`,
          categoryLabel: isMain ? 'College' : ds.campus.name,
          headings: [...buildingKeywords, ...(college.keywords ?? [])],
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
            preview: `${campusTag}${building.name}${floorText}${notesText}`,
            href: `/map?${new URLSearchParams({ ...campusParams, building: building.id, location: location.id })}`,
            categoryLabel,
            headings: [...buildingKeywords, ...(location.keywords ?? [])],
          };
        });

        return [buildingEntry, ...collegeEntries, ...locationEntries];
      });
  });

  const parks: UnifiedSearchItem[] = allMapDatasets.flatMap((ds) => {
    const isMain = ds.campus.id === 'main';
    return ds.parks.map((park) => ({
      slug: `map-park-${ds.campus.id}-${park.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      kind: 'location',
      typeLabel: 'Park',
      title: park.name,
      preview: isMain ? 'Campus park & open area' : `${ds.campus.name} · park & open area`,
      href:
        isMain && park.name.toLowerCase().includes('lover')
          ? '/map?area=lovers-lane'
          : isMain
            ? '/map'
            : `/map?${new URLSearchParams({ campus: ds.campus.id })}`,
      categoryLabel: 'Park',
      headings: ['park', 'grounds', 'campus area', ...(isMain ? [] : [ds.campus.name, ds.campus.shortName])],
    }));
  });

  const directoryRecordTypeLabels: Record<string, string> = {
    'student-organizations': 'Organization',
    'student-governments': 'Student Government',
    'student-publications': 'Publication',
    'student-cultural-groups': 'Cultural Group',
    'bulsu-programs-ay-2027-2028': 'Program',
    'satellite-campus-offices': 'Office',
  };

  const directories: UnifiedSearchItem[] = allDirectories.flatMap((dir) => {
    const recordTypeLabel = directoryRecordTypeLabels[dir.slug] ?? 'Directory Entry';
    const collectionItem: UnifiedSearchItem = {
      slug: dir.slug,
      kind: 'directory',
      typeLabel: 'Directory',
      title: dir.title,
      preview: dir.description,
      href: `/directories/${dir.slug}`,
      categoryLabel: 'Directory',
      headings:
        dir.slug === 'student-organizations'
          ? ['directory', 'organizations']
          : ['directory'],
    };
    const recordItems: UnifiedSearchItem[] =
      'isCustom' in dir
        ? dir.records.map((rec) => ({
            slug: `${dir.slug}-${rec.id}`,
            kind: 'directory',
            typeLabel: recordTypeLabel,
            title: rec.name,
            preview: [rec.category, rec.details].filter(Boolean).join(' · ') || dir.title,
            href: `/directories/${dir.slug}?record=${encodeURIComponent(rec.id)}`,
            categoryLabel: dir.title,
            headings: rec.aliases,
          }))
        : dir.slug === 'student-organizations'
        ? dir.records.map((rec) => ({
            slug: `${dir.slug}-${rec.id}`,
            kind: 'directory',
            typeLabel: recordTypeLabel,
            title: rec.acronym ? `${rec.name} (${rec.acronym})` : rec.name,
            preview:
              rec.scope === 'university-wide'
                ? `University-wide${rec.category ? ` · ${rec.category}` : ''}`
                : rec.college
                  ? `${rec.college.abbr} · ${rec.college.name}`
                  : 'Student organization',
            href: `/directories/${dir.slug}?record=${encodeURIComponent(rec.id)}`,
            categoryLabel: dir.title,
            headings: [
              ...(rec.category ? [rec.category] : []),
              ...rec.aliases,
            ],
          }))
        : dir.slug === 'bulsu-programs-ay-2027-2028'
          ? dir.records.map((rec) => ({
              slug: `${dir.slug}-${rec.id}`,
              kind: 'directory',
              typeLabel: recordTypeLabel,
              title: rec.name,
              preview: `${rec.campus}${rec.college ? ` · ${rec.college.abbr}` : ''} · ${rec.examType === 'board' ? 'Board' : 'Non-Board'}${rec.minGwa ? ` (${rec.minGwa})` : ''}`,
              href: `/directories/${dir.slug}?record=${encodeURIComponent(rec.id)}`,
              categoryLabel: dir.title,
              headings: [
                ...(rec.college ? [rec.college.name] : []),
                ...rec.aliases,
              ],
            }))
          : dir.records.map((rec) => ({
              slug: `${dir.slug}-${rec.id}`,
              kind: 'directory',
              typeLabel: recordTypeLabel,
              title: `${rec.name} (${rec.campus})`,
              preview: `${rec.location}${rec.phone ? ` · ${rec.phone}` : ''}`,
              href: `/directories/${dir.slug}?record=${encodeURIComponent(rec.id)}`,
              categoryLabel: dir.title,
              headings: [
                ...rec.emails,
                ...rec.aliases,
              ],
            }));
    return [collectionItem, ...recordItems];
  });

  const items: UnifiedSearchItem[] = [...documents, ...directories, ...articles, ...events, ...campuses, ...locations, ...parks];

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
