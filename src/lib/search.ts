import type { CategorySlug } from '../data/categories';
import type { CampusLocation } from './map-types';

export type SearchResultKind = 'article' | 'document' | 'directory' | 'event' | 'location';

const SEARCH_KIND_PRIORITY: Record<SearchResultKind, number> = {
  document: 0,
  article: 1,
  event: 2,
  location: 3,
  directory: 4,
};

export interface SearchIndexItem {
  slug: string;
  title: string;
  preview: string;
  category: CategorySlug;
  categoryLabel: string;
  headings: string[];
}

export interface UnifiedSearchItem {
  slug: string;
  kind: SearchResultKind;
  typeLabel: string;
  title: string;
  preview: string;
  href: string;
  categoryLabel: string;
  headings: string[];
}

interface SearchableEntry {
  title: string;
  preview: string;
  categoryLabel: string;
  headings: string[];
  typeLabel?: string;
  kind?: SearchResultKind;
}

/**
 * Derives a concise, human-friendly location type label (e.g., Office, Food Stall, Library)
 * from a campus map location's category and name.
 */
export function getLocationTypeLabel(location: Pick<CampusLocation, 'category' | 'name'>): string {
  const name = location.name.toLowerCase();
  switch (location.category) {
    case 'offices':
      if (name.includes('room') || name.includes('lounge')) return 'Room';
      if (name.includes('center') || name.includes('centre')) return 'Center';
      return 'Office';
    case 'student-services':
      if (name.includes('clinic') || name.includes('medical') || name.includes('dental')) {
        return 'Clinic';
      }
      if (
        name.includes('depot') ||
        name.includes('tindahan') ||
        name.includes('store') ||
        name.includes('shop') ||
        name.includes('centronet')
      ) {
        return 'Store';
      }
      if (name.includes('room')) return 'Room';
      if (name.includes('center') || name.includes('centre')) return 'Center';
      return name.includes('office') ? 'Office' : 'Service';
    case 'laboratories':
      return 'Lab';
    case 'classrooms':
      return name.includes('college') ? 'College' : 'Classroom';
    case 'libraries':
      if (name.includes('gallery') || name.includes('exhibit')) return 'Exhibit';
      if (name.includes('desk')) return 'Desk';
      if (name.includes('room') || name.includes('zone') || name.includes('commons')) {
        return 'Study Space';
      }
      return 'Library';
    case 'food':
      if (name.includes('dorm') || name.includes('housing') || name.includes('hostel')) {
        return 'Housing';
      }
      if (name.includes('cafeteria')) return 'Cafeteria';
      if (name.includes('cafe') || name.includes('coffee')) return 'Cafe';
      if (name.includes('mart') || name.includes('store') || name.includes('kiosk')) return 'Store';
      return 'Food Stall';
    case 'events':
      return 'Venue';
  }
}

/**
 * Score and rank searchable items against a user query.
 * Uses literal substring matching (never RegExp) for zero-crash safety.
 */
export function filterAndRankSearchItems<T extends SearchableEntry>(
  items: readonly T[],
  rawQuery: string,
  limit = 8,
): T[] {
  const normalized = rawQuery.trim().toLowerCase();
  if (!normalized) {
    return [];
  }

  const tokens = normalized.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) {
    return [];
  }

  const scored: Array<{ item: T; score: number }> = [];

  for (const item of items) {
    const title = item.title.toLowerCase();
    const headingsText = item.headings.join(' ').toLowerCase();
    const preview = item.preview.toLowerCase();
    const categoryLabel = item.categoryLabel.toLowerCase();
    const typeLabel = (item.typeLabel ?? '').toLowerCase();
    const combined = `${title} ${headingsText} ${preview} ${categoryLabel} ${typeLabel}`;

    const matchesAllTokens = tokens.every((token) => combined.includes(token));
    if (!matchesAllTokens) {
      continue;
    }

    let score = title.includes(normalized) ? 20 : 0;

    for (const token of tokens) {
      if (title.includes(token)) {
        score += 10;
      }
      if (headingsText.includes(token)) {
        score += 5;
      }
      if (preview.includes(token) || categoryLabel.includes(token) || typeLabel.includes(token)) {
        score += 2;
      }
    }

    if (score > 0) {
      scored.push({ item, score });
    }
  }

  return scored
    .sort((a, b) => {
      if (b.score !== a.score) {
        return b.score - a.score;
      }
      if (a.item.kind && b.item.kind && a.item.kind !== b.item.kind) {
        return SEARCH_KIND_PRIORITY[a.item.kind] - SEARCH_KIND_PRIORITY[b.item.kind];
      }
      if (a.item.kind === 'directory' && b.item.kind === 'directory') {
        const aIsCollection = a.item.categoryLabel === 'Directory' ? 0 : 1;
        const bIsCollection = b.item.categoryLabel === 'Directory' ? 0 : 1;
        if (aIsCollection !== bIsCollection) {
          return aIsCollection - bIsCollection;
        }
      }
      return a.item.title.localeCompare(b.item.title);
    })
    .slice(0, limit)
    .map((entry) => entry.item);
}

/**
 * Score and rank indexed articles against a user search query.
 * Uses literal substring matching (never RegExp) for zero-crash safety.
 */
export function filterAndRankArticles(
  items: readonly SearchIndexItem[],
  rawQuery: string,
  limit = 8,
): SearchIndexItem[] {
  return filterAndRankSearchItems(items, rawQuery, limit);
}
