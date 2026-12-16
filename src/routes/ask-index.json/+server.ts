import type { RequestHandler } from './$types';
import { parseFragment, type DefaultTreeAdapterMap } from 'parse5';
import { CACHE_HEADERS } from '#lib/server/cache';
import { getAllArticles, getDynamicCategoryBySlug } from '#lib/server/content';
import { buildAskChunks, type AskIndexItem } from '#lib/ask';
import aboutPage from '../about/+page.svelte?raw';
import termsPage from '../terms/+page.svelte?raw';
import privacyPage from '../privacy/+page.svelte?raw';
import { ACADEMIC_CALENDAR_EVENTS, ACADEMIC_CALENDAR_META, CALENDAR_CATEGORY_MAP } from '#lib/server/data/academic-calendar';
import { CAMPUS_BUILDINGS, LOCATION_CATEGORY_LABELS } from '#lib/server/data/campus-map';
import { booths } from '../../data/foundation-booths';
import { BOOTH_DIRECTORY_ENABLED } from '#lib/event-config';

let cachedAskIndex: AskIndexItem[] | null = null;

/** Serialize the full article corpus into chunked ask-evidence passages (SW-INT-07). */
function buildAskIndex(): AskIndexItem[] {
  if (cachedAskIndex) {
    return cachedAskIndex;
  }

  const articles: AskIndexItem[] = getAllArticles().map((article) => {
    const categoryMeta = getDynamicCategoryBySlug(article.data.category);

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
      url: `/articles/${article.slug}`,
      chunks: buildAskChunks(article.body),
    };
  });

  const pages = [
    { slug: 'geary-about', title: 'About Geary', url: '/about', raw: aboutPage, date: '' },
    { slug: 'geary-terms', title: 'Terms of Service - Geary', url: '/terms', raw: termsPage, date: '' },
    { slug: 'geary-privacy', title: 'Privacy Policy - Geary', url: '/privacy', raw: privacyPage, date: '' },
  ];
  const staticPages: AskIndexItem[] = pages.map((page) => {
    const content = page.raw.match(/<article class="geary-prose">([\s\S]*?)<\/article>/)?.[1];
    if (!content) throw new Error(`Missing article content for ${page.url}`);
    const fragment = parseFragment(content);
    const headings: string[] = [];
    function extractText(node: DefaultTreeAdapterMap['childNode'] | DefaultTreeAdapterMap['documentFragment']): string {
      if ('value' in node) return node.value;
      if (!('childNodes' in node)) return '';
      const text = node.childNodes.map(extractText).join('');
      if ('tagName' in node && (node.tagName === 'h2' || node.tagName === 'h3')) {
        headings.push(text.trim());
        return `\n\n## ${text.trim()}\n\n`;
      }
      return 'tagName' in node && ['p', 'li', 'ul', 'ol'].includes(node.tagName) ? `${text}\n\n` : text;
    }
    const text = extractText(fragment).replace(/[ \t]+/g, ' ').trim();
    return { slug: page.slug, title: page.title, excerpt: `Information about Geary: ${page.title}`, category: 'geary', categoryLabel: 'About Geary', headings, updatedDate: page.date, url: page.url, chunks: buildAskChunks(text) };
  });
  const calendar: AskIndexItem[] = ACADEMIC_CALENDAR_EVENTS.map((event) => {
    const category = CALENDAR_CATEGORY_MAP[event.category].label;
    const text = `${event.title}. Date: ${event.monthLabel} ${event.dateText}. Academic year: ${ACADEMIC_CALENDAR_META.academicYear}. Category: ${category}.${event.subjectToPresidentialChange ? ` ${ACADEMIC_CALENDAR_META.presidentialNote}` : ''}`;
    return { slug: `calendar-${event.id}`, title: event.title, excerpt: text, category: 'geary', categoryLabel: 'Academic Calendar', headings: [event.monthLabel, category, ACADEMIC_CALENDAR_META.academicYear], updatedDate: '', url: `/calendar?${new URLSearchParams({ month: event.month, event: event.id })}`, chunks: buildAskChunks(text) };
  });
  const map: AskIndexItem[] = CAMPUS_BUILDINGS.filter((building) => building.interactive !== false).flatMap((building) => {
    const entries = [
      { id: building.id, locationId: null, name: building.name, keywords: [building.shortLabel], text: `${building.name}. ${building.summary}` },
      ...(building.colleges ?? []).map((college) => ({ id: college.id, locationId: college.id, name: college.name, keywords: college.keywords ?? [], text: `${college.name} is located in ${building.name}. ${building.summary}` })),
      ...building.locations.map((location) => ({ id: location.id, locationId: location.id, name: location.name, keywords: location.keywords ?? [], text: `${location.name} is located in ${building.name}${location.floor ? `, ${location.floor}` : ''}. Category: ${LOCATION_CATEGORY_LABELS[location.category]}.${location.notes ? ` ${location.notes}` : ''}` })),
    ];
    return entries.map((entry) => ({ slug: `map-${building.id}-${entry.id}`, title: entry.name, excerpt: entry.text, category: 'geary' as const, categoryLabel: 'Campus Map', headings: [building.name, ...entry.keywords], updatedDate: '', url: `/map?${new URLSearchParams({ building: building.id, ...(entry.locationId ? { location: entry.locationId } : {}) })}`, chunks: buildAskChunks(entry.text) }));
  });
  const boothSources: AskIndexItem[] = booths.map((booth, index) => {
    const text = `${booth.name} is an ALABFest: BulSUan’s Grand Bazaar booth at ${booth.area}. ${booth.description ? `Products or services: ${booth.description}. ` : ""}Category: ${booth.category}. The designated booth venue schedule is December 1–4, 2026.${booth.url ? ` Booth page: ${booth.url}` : ""}`;
    return { slug: `alabfest-booth-${index}`, title: booth.name, excerpt: text, category: 'geary', categoryLabel: 'ALABFest Booths', headings: ['ALABFest', 'Foundation Week', 'booths', booth.area, booth.category], updatedDate: '', url: `/booths?${new URLSearchParams({ q: booth.name })}`, chunks: buildAskChunks(text) };
  });
  cachedAskIndex = [...articles, ...staticPages, ...calendar, ...map, ...(BOOTH_DIRECTORY_ENABLED ? boothSources : [])];
  return cachedAskIndex;
}

export const GET: RequestHandler = () => {
  const items = buildAskIndex();

  return new Response(JSON.stringify(items), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      ...CACHE_HEADERS,
    },
  });
};
