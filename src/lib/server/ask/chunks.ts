import { parseFragment, type DefaultTreeAdapterMap } from 'parse5';
import aboutPage from '../../../routes/about/+page.svelte?raw';
import termsPage from '../../../routes/terms/+page.svelte?raw';
import privacyPage from '../../../routes/privacy/+page.svelte?raw';
import { buildDynamicCategories } from '../../../data/categories';
import { booths } from '../../../data/foundation-booths';
import { CALENDAR_CATEGORY_MAP } from '#lib/calendar-types';
import { getDocumentCategoryMeta } from '#lib/documents';
import { BOOTH_DIRECTORY_ENABLED } from '#lib/event-config';
import { LOCATION_CATEGORY_LABELS } from '#lib/map-types';
import type { DbEnv } from '#lib/server/db';
import { loadAllArticles } from '#lib/server/repositories/articles';
import { loadCalendarDataset } from '#lib/server/repositories/calendar';
import { loadAllDirectoriesFromDb } from '#lib/server/repositories/directories';
import { loadAllDocumentsFromDb } from '#lib/server/repositories/documents';
import { loadMapDataset } from '#lib/server/repositories/map';
import { ASK_CHUNK_MAX_CHARS } from '#lib/ask';

export type KnowledgeContentType =
  | 'guide'
  | 'document'
  | 'directory'
  | 'map'
  | 'calendar'
  | 'booth'
  | 'page';

export interface KnowledgeChunk {
  id: string;
  sourceSlug: string;
  contentType: KnowledgeContentType;
  title: string;
  url: string;
  categoryLabel: string;
  headings: string[];
  updatedDate: string;
  excerpt: string;
  text: string;
  contentHash: string;
}

/** Deterministic FNV-1a 64-bit hex hash (safe across Node, Bun, and Workers). */
export function hashChunkContent(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
}

function makeChunk(
  partial: Omit<KnowledgeChunk, 'contentHash'>,
): KnowledgeChunk {
  const text = partial.text.trim() || partial.title;
  return {
    ...partial,
    text,
    contentHash: hashChunkContent(
      `${partial.title}\n${partial.categoryLabel}\n${partial.updatedDate}\n${text}`,
    ),
  };
}

/**
 * Split markdown body by heading boundaries and prepend document/section context
 * so every chunk is self-contained for both BM25 and vector retrieval.
 */
function splitMarkdownWithContext(
  title: string,
  body: string,
  maxChars = ASK_CHUNK_MAX_CHARS,
): Array<{ heading: string; text: string }> {
  const limit = Math.max(250, maxChars);
  const rawSections = body.split(/\n(?=#{1,6}\s)/);
  const results: Array<{ heading: string; text: string }> = [];

  for (const raw of rawSections) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/m);
    const heading = headingMatch ? headingMatch[2].trim() : '';
    const prefix = heading ? `${title} — ${heading}\n` : `${title}\n`;
    const budget = Math.max(180, limit - prefix.length);

    if (trimmed.length <= budget) {
      results.push({ heading, text: `${prefix}${trimmed}` });
      continue;
    }

    const blocks = trimmed.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
    let current = '';
    for (const block of blocks) {
      if (block.length > budget) {
        if (current) {
          results.push({ heading, text: `${prefix}${current}` });
          current = '';
        }
        for (let i = 0; i < block.length; i += budget) {
          results.push({ heading, text: `${prefix}${block.slice(i, i + budget)}` });
        }
        continue;
      }
      if (current && current.length + block.length + 2 > budget) {
        results.push({ heading, text: `${prefix}${current}` });
        current = block;
      } else {
        current = current ? `${current}\n\n${block}` : block;
      }
    }
    if (current) {
      results.push({ heading, text: `${prefix}${current}` });
    }
  }

  return results.length > 0 ? results : [{ heading: '', text: `${title}\n${body.trim()}`.trim() }];
}

/** Pack complete record lines into chunks without cutting mid-record. */
function packRecordLines(
  header: string,
  lines: string[],
  maxChars = ASK_CHUNK_MAX_CHARS,
): string[] {
  const budget = Math.max(250, maxChars - header.length - 2);
  const chunks: string[] = [];
  let current = '';

  for (const line of lines) {
    const clean = line.trim();
    if (!clean) continue;
    if (current && current.length + clean.length + 1 > budget) {
      chunks.push(`${header}\n${current}`);
      current = clean;
    } else {
      current = current ? `${current}\n${clean}` : clean;
    }
  }
  if (current) {
    chunks.push(`${header}\n${current}`);
  }
  return chunks.length > 0 ? chunks : [header];
}

function extractStaticPageText(raw: string, url: string): { text: string; headings: string[] } {
  const content = raw.match(/<article class="geary-prose">([\s\S]*?)<\/article>/)?.[1];
  if (!content) throw new Error(`Missing article content for ${url}`);
  const fragment = parseFragment(content);
  const headings: string[] = [];
  function extract(
    node: DefaultTreeAdapterMap['childNode'] | DefaultTreeAdapterMap['documentFragment'],
  ): string {
    if ('value' in node) return node.value;
    if (!('childNodes' in node)) return '';
    const text = node.childNodes.map(extract).join('');
    if ('tagName' in node && (node.tagName === 'h2' || node.tagName === 'h3')) {
      headings.push(text.trim());
      return `\n\n## ${text.trim()}\n\n`;
    }
    return 'tagName' in node && ['p', 'li', 'ul', 'ol'].includes(node.tagName) ? `${text}\n\n` : text;
  }
  return {
    text: extract(fragment).replace(/[ \t]+/g, ' ').trim(),
    headings,
  };
}

/** Build context-enriched, record-aware knowledge chunks for the entire Geary corpus. */
export async function buildKnowledgeChunks(runtimeEnv?: DbEnv): Promise<KnowledgeChunk[]> {
  const [allArticles, calendarDataset, mapDataset, allDocuments, allDirectories] = await Promise.all([
    loadAllArticles(runtimeEnv),
    loadCalendarDataset(runtimeEnv),
    loadMapDataset(runtimeEnv),
    loadAllDocumentsFromDb(runtimeEnv),
    loadAllDirectoriesFromDb(runtimeEnv),
  ]);

  const categoryBySlug = new Map(buildDynamicCategories(allArticles).map((c) => [c.slug, c]));
  const chunks: KnowledgeChunk[] = [];

  for (const article of allArticles) {
    const categoryMeta = categoryBySlug.get(article.data.category);
    const categoryLabel = categoryMeta?.title ?? article.data.category;
    const headings = article.headings
      .filter((h) => h.depth === 2 || h.depth === 3)
      .map((h) => h.text);
    const updatedDate = article.data.updatedDate.toISOString().slice(0, 10);
    const sections = splitMarkdownWithContext(article.data.title, article.body);
    sections.forEach((section, index) => {
      chunks.push(
        makeChunk({
          id: `guide:${article.slug}:c${index + 1}`,
          sourceSlug: article.slug,
          contentType: 'guide',
          title: article.data.title,
          url: `/guides/${article.slug}`,
          categoryLabel,
          headings: section.heading ? [section.heading, ...headings] : headings,
          updatedDate,
          excerpt: article.preview,
          text: section.text,
        }),
      );
    });
  }

  for (const doc of allDocuments) {
    const categoryLabel = `Document · ${getDocumentCategoryMeta(doc.category).title}`;
    const headings = [...doc.aliases, ...(doc.issuingOffice ? [doc.issuingOffice.name] : [])];
    const header = `${doc.name}${doc.aliases.length > 0 ? ` (${doc.aliases.join(', ')})` : ''}`;

    const overviewParts = [
      doc.shortDescription,
      doc.summary?.fee ? `Fee: ${doc.summary.fee}.` : '',
      doc.summary?.processingTime ? `Processing time: ${doc.summary.processingTime}.` : '',
      doc.issuingOffice ? `Issuing office: ${doc.issuingOffice.name}.` : '',
    ].filter(Boolean);
    chunks.push(
      makeChunk({
        id: `doc:${doc.slug}:overview`,
        sourceSlug: `doc-${doc.slug}`,
        contentType: 'document',
        title: doc.name,
        url: `/documents/${doc.slug}`,
        categoryLabel,
        headings,
        updatedDate: doc.updatedDate,
        excerpt: doc.shortDescription,
        text: `${header} — Overview & Fees\n${overviewParts.join(' ')}`,
      }),
    );

    if (doc.requirements && doc.requirements.length > 0) {
      const reqLines = doc.requirements.flatMap((g) => [
        ...(g.group ? [`Group: ${g.group}`] : []),
        ...g.items.map((item) => `- ${item.label}${item.quantity ? ` (${item.quantity})` : ''}${item.note ? `: ${item.note}` : ''}`),
      ]);
      const packed = packRecordLines(`${header} — Requirements`, reqLines);
      packed.forEach((text, i) => {
        chunks.push(
          makeChunk({
            id: `doc:${doc.slug}:req${i + 1}`,
            sourceSlug: `doc-${doc.slug}`,
            contentType: 'document',
            title: doc.name,
            url: `/documents/${doc.slug}`,
            categoryLabel,
            headings: ['Requirements', ...headings],
            updatedDate: doc.updatedDate,
            excerpt: doc.shortDescription,
            text,
          }),
        );
      });
    }

    if (doc.steps && doc.steps.length > 0) {
      const stepLines = doc.steps.map((s, idx) => `${idx + 1}. ${s.title}: ${s.instructions}`);
      const packed = packRecordLines(`${header} — Step-by-step Procedure`, stepLines);
      packed.forEach((text, i) => {
        chunks.push(
          makeChunk({
            id: `doc:${doc.slug}:steps${i + 1}`,
            sourceSlug: `doc-${doc.slug}`,
            contentType: 'document',
            title: doc.name,
            url: `/documents/${doc.slug}`,
            categoryLabel,
            headings: ['Step-by-step', ...headings],
            updatedDate: doc.updatedDate,
            excerpt: doc.shortDescription,
            text,
          }),
        );
      });
    }

    if (doc.faqs && doc.faqs.length > 0) {
      const faqLines = doc.faqs.map((f) => `Q: ${f.question}\nA: ${f.answer}`);
      const packed = packRecordLines(`${header} — FAQs`, faqLines);
      packed.forEach((text, i) => {
        chunks.push(
          makeChunk({
            id: `doc:${doc.slug}:faq${i + 1}`,
            sourceSlug: `doc-${doc.slug}`,
            contentType: 'document',
            title: doc.name,
            url: `/documents/${doc.slug}`,
            categoryLabel,
            headings: ['FAQs', ...headings],
            updatedDate: doc.updatedDate,
            excerpt: doc.shortDescription,
            text,
          }),
        );
      });
    }
  }

  for (const dir of allDirectories) {
    const updatedDate = dir.updatedDate.toISOString().slice(0, 10);
    const lines =
      'isCustom' in dir
        ? dir.records.map((rec) => `- ${rec.name}${rec.details ? ` (${rec.details})` : ''}`)
        : dir.slug === 'student-organizations'
          ? dir.records.map(
              (rec) =>
                `- ${rec.name}${rec.acronym ? ` (${rec.acronym})` : ''} — ${rec.college ? rec.college.abbr : (rec.category ?? rec.scope)}`,
            )
          : dir.slug === 'bulsu-programs-ay-2027-2028'
            ? dir.records.map(
                (rec) =>
                  `- ${rec.name} (${rec.campus}${rec.college ? `, ${rec.college.abbr}` : ''}, ${rec.examType === 'board' ? 'Board' : 'Non-Board'}, min GWA ${rec.minGwa}${rec.isNew ? ', New Program' : ''})`,
              )
            : dir.records.map(
                (rec) =>
                  `- ${rec.name} (${rec.campus}, ${rec.location}${rec.emails.length > 0 ? `, ${rec.emails.join(', ')}` : ''}${rec.phone ? `, ${rec.phone}` : ''})`,
              );

    const packed = packRecordLines(`${dir.title}\n${dir.description}`, lines);
    const headings =
      !('isCustom' in dir) && dir.slug === 'student-organizations'
        ? dir.records.flatMap((r) => (r.acronym ? [r.name, r.acronym] : [r.name])).slice(0, 30)
        : dir.records.map((r) => r.name).slice(0, 30);

    packed.forEach((text, i) => {
      chunks.push(
        makeChunk({
          id: `dir:${dir.slug}:c${i + 1}`,
          sourceSlug: `dir-${dir.slug}`,
          contentType: 'directory',
          title: dir.title,
          url: `/directories/${dir.slug}`,
          categoryLabel: 'Directory',
          headings,
          updatedDate,
          excerpt: dir.description,
          text,
        }),
      );
    });
  }

  for (const page of [
    { slug: 'geary-about', title: 'About Geary', url: '/about', raw: aboutPage },
    { slug: 'geary-terms', title: 'Terms of Service - Geary', url: '/terms', raw: termsPage },
    { slug: 'geary-privacy', title: 'Privacy Policy - Geary', url: '/privacy', raw: privacyPage },
  ]) {
    const { text, headings } = extractStaticPageText(page.raw, page.url);
    const sections = splitMarkdownWithContext(page.title, text);
    sections.forEach((section, i) => {
      chunks.push(
        makeChunk({
          id: `page:${page.slug}:c${i + 1}`,
          sourceSlug: page.slug,
          contentType: 'page',
          title: page.title,
          url: page.url,
          categoryLabel: 'About Geary',
          headings,
          updatedDate: '',
          excerpt: `Information about Geary: ${page.title}`,
          text: section.text,
        }),
      );
    });
  }

  for (const event of calendarDataset.events) {
    const category = CALENDAR_CATEGORY_MAP[event.category].label;
    const text = `${event.title}. Date: ${event.monthLabel} ${event.dateText}. Academic year: ${calendarDataset.meta.academicYear}. Category: ${category}.${event.subjectToPresidentialChange ? ` ${calendarDataset.meta.presidentialNote}` : ''}`;
    chunks.push(
      makeChunk({
        id: `calendar:${event.id}`,
        sourceSlug: `calendar-${event.id}`,
        contentType: 'calendar',
        title: event.title,
        url: `/calendar?${new URLSearchParams({ month: event.month, event: event.id })}`,
        categoryLabel: 'Academic Calendar',
        headings: [event.monthLabel, category, calendarDataset.meta.academicYear],
        updatedDate: '',
        excerpt: text,
        text,
      }),
    );
  }

  for (const building of mapDataset.buildings.filter((b) => b.interactive !== false)) {
    const entries = [
      { id: building.id, locationId: null, name: building.name, keywords: [building.shortLabel], text: `${building.name}.${building.summary ? ` ${building.summary}` : ''}` },
      ...(building.colleges ?? []).map((college) => ({
        id: college.id,
        locationId: college.id,
        name: college.name,
        keywords: college.keywords ?? [],
        text: `${college.name} is located in ${building.name}.${building.summary ? ` ${building.summary}` : ''}`,
      })),
      ...building.locations.map((loc) => ({
        id: loc.id,
        locationId: loc.id,
        name: loc.name,
        keywords: loc.keywords ?? [],
        text: `${loc.name} is located in ${building.name}${loc.floor ? `, ${loc.floor}` : ''}. Category: ${LOCATION_CATEGORY_LABELS[loc.category]}.${loc.notes ? ` ${loc.notes}` : ''}${loc.phone ? ` Phone: ${loc.phone}.` : ''}${loc.emails?.length ? ` Email: ${loc.emails.join(', ')}.` : ''}`,
      })),
    ];
    for (const entry of entries) {
      chunks.push(
        makeChunk({
          id: `map:${building.id}:${entry.id}`,
          sourceSlug: `map-${building.id}-${entry.id}`,
          contentType: 'map',
          title: entry.name,
          url: `/map?${new URLSearchParams({ building: building.id, ...(entry.locationId ? { location: entry.locationId } : {}) })}`,
          categoryLabel: 'Campus Map',
          headings: [building.name, ...entry.keywords],
          updatedDate: '',
          excerpt: entry.text,
          text: entry.text,
        }),
      );
    }
  }

  if (BOOTH_DIRECTORY_ENABLED) {
    booths.forEach((booth, index) => {
      const text = `${booth.name} is an ALABFest: BulSUan’s Grand Bazaar booth at ${booth.area}. ${booth.description ? `Products or services: ${booth.description}. ` : ''}Category: ${booth.category}. The designated booth venue schedule is December 1–4, 2026.${booth.url ? ` Booth page: ${booth.url}` : ''}`;
      chunks.push(
        makeChunk({
          id: `booth:${index}`,
          sourceSlug: `alabfest-booth-${index}`,
          contentType: 'booth',
          title: booth.name,
          url: `/booths?${new URLSearchParams({ q: booth.name })}`,
          categoryLabel: 'ALABFest Booths',
          headings: ['ALABFest', 'Foundation Week', 'booths', booth.area, booth.category],
          updatedDate: '',
          excerpt: text,
          text,
        }),
      );
    });
  }

  return chunks;
}
