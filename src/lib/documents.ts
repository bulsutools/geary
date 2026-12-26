import { formatCategoryTitle, normalizeCategory } from '../data/categories';
import {
  DOCUMENT_CATEGORIES,
  type DocumentCategoryMeta,
  type DocumentCategorySlug,
} from './document-categories';
import type { DocumentFrontmatter } from './document-schema';

export interface CompiledDocumentFaq {
  question: string;
  answer: string;
  answerHtml: string;
}

export interface CompiledDocument extends DocumentFrontmatter {
  additionalNotesHtml?: string;
  compiledFaqs?: CompiledDocumentFaq[];
}

export function getDocumentCategoryMeta(
  slug: DocumentCategorySlug,
  categories?: readonly DocumentCategoryMeta[],
): DocumentCategoryMeta {
  const normalized = normalizeCategory(slug);
  const found =
    categories?.find((c) => c.slug === normalized || c.slug === slug) ??
    DOCUMENT_CATEGORIES.find((c) => c.slug === normalized || c.slug === slug);
  if (found) return found;
  const title = formatCategoryTitle(normalized || slug) || 'Documents';
  return {
    slug: normalized || slug,
    title,
    description: `BulSU documents under ${title}.`,
    icon: 'document',
  };
}

/**
 * Filter and rank documents by category and literal-substring token matching
 * across official name, short description, category title, aliases, and issuing office.
 */
export function filterDocuments<T extends DocumentFrontmatter>(
  documents: readonly T[],
  rawQuery: string,
  category: DocumentCategorySlug | 'all' = 'all',
): T[] {
  const byCategory =
    category === 'all' ? [...documents] : documents.filter((doc) => doc.category === category);

  const normalized = rawQuery.trim().toLowerCase();
  if (!normalized) {
    return byCategory.sort((a, b) => a.name.localeCompare(b.name));
  }

  const tokens = normalized.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) {
    return byCategory.sort((a, b) => a.name.localeCompare(b.name));
  }

  const scored: Array<{ doc: T; score: number }> = [];

  for (const doc of byCategory) {
    const name = doc.name.toLowerCase();
    const aliases = doc.aliases.join(' ').toLowerCase();
    const desc = doc.shortDescription.toLowerCase();
    const categoryTitle = getDocumentCategoryMeta(doc.category).title.toLowerCase();
    const office = (doc.issuingOffice?.name ?? doc.summary?.issuingOffice ?? '').toLowerCase();
    const combined = `${name} ${aliases} ${desc} ${categoryTitle} ${office}`;

    if (!tokens.every((token) => combined.includes(token))) {
      continue;
    }

    let score = name.includes(normalized) ? 20 : aliases.includes(normalized) ? 15 : 0;
    for (const token of tokens) {
      if (name.includes(token)) score += 10;
      if (aliases.includes(token)) score += 7;
      if (desc.includes(token) || categoryTitle.includes(token) || office.includes(token)) {
        score += 2;
      }
    }

    scored.push({ doc, score });
  }

  return scored
    .sort((a, b) => (b.score !== a.score ? b.score - a.score : a.doc.name.localeCompare(b.doc.name)))
    .map((entry) => entry.doc);
}

/**
 * Format a document's official name and all applicable requirement groups
 * into a clean, readable plain-text checklist for clipboard copy.
 */
export function formatRequirementsForCopy(doc: Pick<DocumentFrontmatter, 'name' | 'requirements'>): string {
  const lines: string[] = [`${doc.name} - Requirements`];
  const groups = doc.requirements ?? [];

  for (const group of groups) {
    lines.push('');
    if (group.group) {
      lines.push(`${group.group}:`);
    }
    if (group.note) {
      lines.push(`(${group.note})`);
    }
    for (const item of group.items) {
      const qty = item.quantity ? `[${item.quantity}] ` : '';
      const note = item.note ? ` - ${item.note}` : '';
      lines.push(`- ${qty}${item.label}${note}`);
    }
  }

  return lines.join('\n').trim();
}
