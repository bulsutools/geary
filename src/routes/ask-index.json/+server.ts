import { structuredCollection } from '#lib/directory-collections';
import type { RequestHandler } from './$types';
import { LONG_CACHE_HEADERS } from '#lib/server/cache';
import { buildDynamicCategories } from '../../data/categories';
import { getDb, type DbEnv } from '#lib/server/db';
import { logServerError } from '#lib/server/log';
import { loadAllArticles } from '#lib/server/repositories/articles';
import { buildAskChunks, type AskIndexItem } from '#lib/ask';
import { CALENDAR_CATEGORY_MAP } from '#lib/calendar-types';
import { LOCATION_CATEGORY_LABELS } from '#lib/map-types';
import { loadCalendarDataset } from '#lib/server/repositories/calendar';
import { loadMapDataset } from '#lib/server/repositories/map';
import { loadAllDocumentsFromDb } from '#lib/server/repositories/documents';
import { loadAllDirectoriesFromDb } from '#lib/server/repositories/directories';
import { getDocumentCategoryMeta } from '#lib/documents';
import { getCachedAskIndex, setCachedAskIndex } from '#lib/server/cache-purge';
import { booths } from '../../data/foundation-booths';
import { BOOTH_DIRECTORY_ENABLED } from '#lib/event-config';

const STATIC_ASK_PAGES: ReadonlyArray<{
  slug: string;
  title: string;
  url: string;
  headings: string[];
  text: string;
}> = [
  {
    slug: 'geary-about',
    title: 'About Geary',
    url: '/about',
    headings: ['What Geary Is', 'Who Maintains Geary', 'Corrections and Contributions'],
    text: 'Geary is a student-managed information portal and handbook for Bulacan State University (BulSU) students. It organizes student guides, university documents, directories, campus map locations, and the academic calendar in one place. Students can suggest corrections or additions through the Contribute page.',
  },
  {
    slug: 'geary-terms',
    title: 'Terms of Service - Geary',
    url: '/terms',
    headings: ['Informational Purpose', 'Official Sources'],
    text: 'Geary provides student-maintained reference information compiled from official Bulacan State University sources. For legally binding or time-sensitive decisions, always confirm with the relevant university office or official memo.',
  },
  {
    slug: 'geary-privacy',
    title: 'Privacy Policy - Geary',
    url: '/privacy',
    headings: ['Data Collection', 'Contributions'],
    text: 'Geary does not require student accounts for browsing public guides, documents, directories, maps, or calendars. Contribution forms collect only the details voluntarily submitted to review corrections.',
  },
];

/** Serialize the full corpus into chunked ask-evidence passages without runtime HTML parsing. */
async function buildAskIndex(runtimeEnv?: DbEnv): Promise<AskIndexItem[]> {
  const existing = getCachedAskIndex();
  if (existing) {
    return existing;
  }

  const db = await getDb(runtimeEnv);
  const [allArticles, calendarDataset, mapDataset, allDocuments, allDirectories] = await Promise.all([
    loadAllArticles(runtimeEnv, db),
    loadCalendarDataset(runtimeEnv, false, db),
    loadMapDataset(runtimeEnv, db),
    loadAllDocumentsFromDb(runtimeEnv, db, false),
    loadAllDirectoriesFromDb(runtimeEnv, false, db),
  ]);
  const categoryBySlug = new Map(buildDynamicCategories(allArticles).map((c) => [c.slug, c]));

  const articles: AskIndexItem[] = allArticles.map((article) => {
    const categoryMeta = categoryBySlug.get(article.data.category);

    return {
      slug: article.slug,
      title: article.data.title,
      excerpt: article.preview,
      category: article.data.category,
      categoryLabel: categoryMeta?.title ?? article.data.category,
      headings: article.headings
        .filter((h) => h.depth === 2 || h.depth === 3)
        .map((h) => h.text),
      updatedDate: article.data.updatedDate.toISOString().slice(0, 10),
      url: `/guides/${article.slug}`,
      chunks: buildAskChunks(article.body),
    };
  });

  const staticPages: AskIndexItem[] = STATIC_ASK_PAGES.map((page) => ({
    slug: page.slug,
    title: page.title,
    excerpt: `Information about Geary: ${page.title}`,
    category: 'geary',
    categoryLabel: 'About Geary',
    headings: page.headings,
    updatedDate: '',
    url: page.url,
    chunks: buildAskChunks(page.text),
  }));

  const calendar: AskIndexItem[] = calendarDataset.events.map((event) => {
    const category = CALENDAR_CATEGORY_MAP[event.category].label;
    const text = `${event.title}. Date: ${event.monthLabel} ${event.dateText}. Academic year: ${calendarDataset.meta.academicYear}. Category: ${category}.${event.subjectToPresidentialChange ? ` ${calendarDataset.meta.presidentialNote}` : ''}`;
    return {
      slug: `calendar-${event.id}`,
      title: event.title,
      excerpt: text,
      category: 'geary',
      categoryLabel: 'Academic Calendar',
      headings: [event.monthLabel, category, calendarDataset.meta.academicYear],
      updatedDate: '',
      url: `/calendar?${new URLSearchParams({ month: event.month, event: event.id })}`,
      chunks: buildAskChunks(text),
    };
  });

  const map: AskIndexItem[] = mapDataset.buildings
    .filter((building) => building.interactive !== false)
    .flatMap((building) => {
      const entries = [
        { id: building.id, locationId: null, name: building.name, keywords: [building.shortLabel], text: `${building.name}. ${building.summary}` },
        ...(building.colleges ?? []).map((college) => ({ id: college.id, locationId: college.id, name: college.name, keywords: college.keywords ?? [], text: `${college.name} is located in ${building.name}. ${building.summary}` })),
        ...building.locations.map((location) => ({ id: location.id, locationId: location.id, name: location.name, keywords: location.keywords ?? [], text: `${location.name} is located in ${building.name}${location.floor ? `, ${location.floor}` : ''}. Category: ${LOCATION_CATEGORY_LABELS[location.category]}.${location.notes ? ` ${location.notes}` : ''}` })),
      ];
      return entries.map((entry) => ({
        slug: `map-${building.id}-${entry.id}`,
        title: entry.name,
        excerpt: entry.text,
        category: 'geary' as const,
        categoryLabel: 'Campus Map',
        headings: [building.name, ...entry.keywords],
        updatedDate: '',
        url: `/map?${new URLSearchParams({ building: building.id, ...(entry.locationId ? { location: entry.locationId } : {}) })}`,
        chunks: buildAskChunks(entry.text),
      }));
    });

  const boothSources: AskIndexItem[] = booths.map((booth, index) => {
    const text = `${booth.name} is an ALABFest: BulSUan’s Grand Bazaar booth at ${booth.area}. ${booth.description ? `Products or services: ${booth.description}. ` : ''}Category: ${booth.category}. The designated booth venue schedule is December 1–4, 2026.${booth.url ? ` Booth page: ${booth.url}` : ''}`;
    return {
      slug: `alabfest-booth-${index}`,
      title: booth.name,
      excerpt: text,
      category: 'geary',
      categoryLabel: 'ALABFest Booths',
      headings: ['ALABFest', 'Foundation Week', 'booths', booth.area, booth.category],
      updatedDate: '',
      url: `/booths?${new URLSearchParams({ q: booth.name })}`,
      chunks: buildAskChunks(text),
    };
  });

  const documents: AskIndexItem[] = allDocuments.map((doc) => {
    const reqText = (doc.requirements ?? [])
      .map((g) => `${g.group ? `${g.group}: ` : ''}${g.items.map((i) => i.label).join(', ')}`)
      .join(' ');
    const stepsText = (doc.steps ?? []).map((s, idx) => `${idx + 1}. ${s.title}: ${s.instructions}`).join(' ');
    const faqsText = (doc.faqs ?? []).map((f) => `${f.question} ${f.answer}`).join(' ');
    const text = `${doc.name}. ${doc.shortDescription} ${doc.summary?.fee ? `Fee: ${doc.summary.fee}. ` : ''}${doc.summary?.processingTime ? `Processing time: ${doc.summary.processingTime}. ` : ''}${reqText} ${stepsText} ${faqsText}`.trim();
    return {
      slug: `doc-${doc.slug}`,
      title: doc.name,
      excerpt: doc.shortDescription,
      category: 'documents',
      categoryLabel: `Document · ${getDocumentCategoryMeta(doc.category).title}`,
      headings: [...doc.aliases, ...(doc.issuingOffice ? [doc.issuingOffice.name] : [])],
      updatedDate: doc.updatedDate,
      url: `/documents/${doc.slug}`,
      chunks: buildAskChunks(text),
    };
  });

  const directories: AskIndexItem[] = allDirectories
    .filter((dir) => !structuredCollection(dir.slug))
    .map((dir) => {
      const recordsText =
        'isCustom' in dir
          ? dir.records.map((rec) => `${rec.name}${rec.details ? ` (${rec.details})` : ''}`).join('; ')
          : dir.slug === 'student-organizations'
            ? dir.records
                .map(
                  (rec) =>
                    `${rec.name}${rec.acronym ? ` (${rec.acronym})` : ''} — ${rec.college ? rec.college.abbr : (rec.category ?? rec.scope)}`,
                )
                .join('; ')
            : dir.slug === 'bulsu-programs-ay-2027-2028'
              ? dir.records
                  .map(
                    (rec) =>
                      `${rec.name} (${rec.campus}${rec.college ? `, ${rec.college.abbr}` : ''}, ${rec.examType === 'board' ? 'Board' : 'Non-Board'}, min GWA ${rec.minGwa}${rec.isNew ? ', New Program' : ''})`,
                  )
                  .join('; ')
              : dir.records
                  .map(
                    (rec) =>
                      `${rec.name} (${rec.campus}, ${rec.location}${rec.emails.length > 0 ? `, ${rec.emails.join(', ')}` : ''}${rec.phone ? `, ${rec.phone}` : ''})`,
                  )
                  .join('; ');
      const text = `${dir.title}. ${dir.description} Entries: ${recordsText}`;
      return {
        slug: `dir-${dir.slug}`,
        title: dir.title,
        excerpt: dir.description,
        category: dir.slug === 'bulsu-programs-ay-2027-2028' ? 'academics' : dir.slug === 'satellite-campus-offices' ? 'campus' : 'organizations',
        categoryLabel: 'Directory',
        headings:
          !('isCustom' in dir) && dir.slug === 'student-organizations'
            ? dir.records.flatMap((r) => (r.acronym ? [r.name, r.acronym] : [r.name])).slice(0, 30)
            : dir.records.map((r) => r.name).slice(0, 30),
        updatedDate: dir.updatedDate.toISOString().slice(0, 10),
        url: `/directories/${dir.slug}`,
        chunks: buildAskChunks(text),
      };
    });

  const combined = [
    ...documents,
    ...directories,
    ...articles,
    ...staticPages,
    ...calendar,
    ...map,
    ...(BOOTH_DIRECTORY_ENABLED ? boothSources : []),
  ];
  setCachedAskIndex(combined);
  return combined;
}

export const GET: RequestHandler = async ({ platform, url }) => {
  try {
    const items = await buildAskIndex(platform?.env);

    return new Response(JSON.stringify(items), {
      headers: {
        'content-type': 'application/json; charset=utf-8',
        ...LONG_CACHE_HEADERS,
      },
    });
  } catch (err) {
    logServerError(err, { scope: 'ask-index.GET', route: url.pathname });
    return new Response(JSON.stringify({ error: 'Ask index temporarily unavailable' }), {
      status: 503,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'retry-after': '30',
        'cache-control': 'no-store',
      },
    });
  }
};
