export const CATEGORY_ICONS = [
  'admission',
  'academics',
  'document',
  'certifications',
  'scholarship',
  'policy',
  'organizations',
  'athletics',
  'campus',
  'health',
  'technology',
  'careers',
  'graduation',
] as const;

export type CategoryIcon = (typeof CATEGORY_ICONS)[number];

export const CATEGORY_ICON_PATHS: Record<CategoryIcon, string> = {
  admission:
    'M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2m-6 9 2 2 4-4',
  academics:
    'M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20',
  document:
    'M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7ZM14 2v4a2 2 0 0 0 2 2h4M10 9H8m8 4H8m8 4H8',
  certifications:
    'M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12Zm3.47-1.11L17 22l-5-3-5 3 1.53-8.11',
  scholarship:
    'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z',
  policy:
    'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Zm-3-10 2 2 4-4',
  organizations:
    'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm13 10v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
  athletics:
    'M6 9H4.5a2.5 2.5 0 0 1 0-5H6m12 5h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22m7-7.34V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22M18 2H6v7a6 6 0 0 0 12 0V2Z',
  campus:
    'M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Zm-8 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  health:
    'M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2Zm-7 5v8m-4-4h8',
  technology:
    'M20 16V7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9m16 0H4m16 0 1.28 2.55a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45L4 16',
  careers:
    'M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16m-4-4h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2Z',
  graduation:
    'M22 10v6M2 10l10-5 10 5-10 5-10-5Zm4 2.5V17c0 1.66 2.69 3 6 3s6-1.34 6-3v-4.5',
};

export type CategorySlug = string;

export interface CategoryMeta {
  slug: CategorySlug;
  title: string;
  description: string;
  icon: CategoryIcon;
}

/** Normalize a raw category string into a lowercase kebab-case slug to prevent duplicates. */
export function normalizeCategory(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Convert a normalized category slug (e.g. `student-life`) into Title Case (`Student Life`). */
export function formatCategoryTitle(slug: string): string {
  return normalizeCategory(slug)
    .split('-')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

const DEFAULT_CATEGORY_META: Record<string, { icon: CategoryIcon; description: string }> = {
  enrollment: {
    icon: 'admission',
    description:
      'Step-by-step requirements and timelines for freshmen, shiftees, transferees, adding/dropping, and COR.',
  },
  academics: {
    icon: 'academics',
    description:
      'Grades, INC completion, GWA & Latin honors, retention/probation rules, and thesis/OJT articles.',
  },
  scholarships: {
    icon: 'scholarship',
    description:
      'Academic scholarships, UniFAST TES/TDP grants, CHED/DOST, and LGU financial assistance.',
  },
  policies: {
    icon: 'policy',
    description:
      'Dress code and uniform rules, attendance, student conduct, grievances, disciplinary hearings, and trips.',
  },
  organizations: {
    icon: 'organizations',
    description:
      'Student org recognition, advisers, fraternities, activity permits, postings, fundraising, and campus media.',
  },
  campus: {
    icon: 'campus',
    description:
      'Library, housing, dining, and campus safety guidelines.',
  },
  health: {
    icon: 'health',
    description:
      'University clinic, student insurance, and guidance and counseling services.',
  },
  technology: {
    icon: 'technology',
    description:
      'BulSU Microsoft student accounts, Office 365, and Azure benefits.',
  },
  athletics: {
    icon: 'athletics',
    description:
      'Varsity sports, cultural arts, and university competitions.',
  },
  careers: {
    icon: 'careers',
    description:
      'Internships, OJT, job placement, and student assistantships.',
  },
  graduation: {
    icon: 'graduation',
    description:
      'Graduation requirements, clearances, and Latin honors.',
  },
};

export const CATEGORY_SLUGS = Object.keys(DEFAULT_CATEGORY_META);

export const CATEGORIES: readonly CategoryMeta[] = CATEGORY_SLUGS.map((slug) => ({
  slug,
  title: formatCategoryTitle(slug),
  ...DEFAULT_CATEGORY_META[slug]!,
}));

/** Build dynamic category metadata from loaded articles, resolving icons and Title Case labels. */
export function buildDynamicCategories(
  articles: readonly { data: { category: string; categoryIcon?: CategoryIcon } }[],
  stored: readonly { slug: string; title: string; icon?: CategoryIcon }[] = [],
): CategoryMeta[] {
  const map = new Map<string, CategoryMeta>();

  for (const article of articles) {
    const slug = normalizeCategory(article.data.category);
    if (!slug) continue;

    const existing = map.get(slug);
    if (existing) {
      if (article.data.categoryIcon && !existing.icon) {
        existing.icon = article.data.categoryIcon;
      }
      continue;
    }

    const title = formatCategoryTitle(slug);
    const defaults = DEFAULT_CATEGORY_META[slug];
    map.set(slug, {
      slug,
      title,
      description: defaults?.description ?? `BulSU student articles on ${title}.`,
      icon: article.data.categoryIcon ?? defaults?.icon ?? 'document',
    });
  }

  for (const item of stored) {
    const slug = normalizeCategory(item.slug);
    if (!slug) continue;
    const title = item.title.trim() || formatCategoryTitle(slug);
    const defaults = DEFAULT_CATEGORY_META[slug];
    const existing = map.get(slug);
    if (existing) {
      existing.title = title;
      if (item.icon) existing.icon = item.icon;
    } else {
      map.set(slug, {
        slug,
        title,
        description: defaults?.description ?? `BulSU student articles on ${title}.`,
        icon: item.icon ?? defaults?.icon ?? 'document',
      });
    }
  }

  return Array.from(map.values()).sort((a, b) => a.title.localeCompare(b.title));
}

/** Resolve category metadata for any normalized slug, using built-in defaults when available. */
export function getCategoryBySlug(slug: string): CategoryMeta | undefined {
  const normalized = normalizeCategory(slug);
  if (!normalized) return undefined;
  const title = formatCategoryTitle(normalized);
  const defaults = DEFAULT_CATEGORY_META[normalized];
  return {
    slug: normalized,
    title,
    description: defaults?.description ?? `BulSU student articles on ${title}.`,
    icon: defaults?.icon ?? 'document',
  };
}
