export type FreshnessStatus = 'current' | 'aging' | 'stale';
export type FreshnessMode = 'auto' | 'time-sensitive' | 'evergreen';

export interface ArticleFreshness {
  status: FreshnessStatus;
  score: number;
  ageDays: number;
  isTimeSensitive: boolean;
  mode: FreshnessMode;
  label: string;
}

export function normalizeFreshnessMode(raw?: string | null): FreshnessMode {
  if (raw === 'time-sensitive' || raw === 'evergreen') return raw;
  return 'auto';
}

const TIME_SENSITIVE_CATEGORIES = new Set([
  'enrollment',
  'scholarships',
  'documents',
  'academics',
]);

const TIME_SENSITIVE_CLAIM_PATTERNS = [
  /₱|PHP\b|\b\d[\d,]*(?:\.\d+)?\s*(?:pesos?|php)\b/i,
  /\b(?:deadline|due (?:by|date|on)|apply (?:by|before|until|no later than)|submission (?:deadline|date|is due)|cut-?off|last day to)\b/i,
  /\b(?:as of|effective (?:as of|from|on)|starting (?:on|from|in)|beginning (?:on|from)|from AY|A\.Y\.\s*20\d\d)\b/i,
];

/** Detect whether an article body contains fees, deadlines, or AY-specific claims. */
export function hasTimeSensitiveClaims(body: string): boolean {
  return TIME_SENSITIVE_CLAIM_PATTERNS.some((re) => re.test(body));
}

/** Evaluate reader-facing article freshness from updatedDate, category, and body claims. */
export function getArticleFreshness(
  input: {
    updatedDate: Date | string;
    category: string;
    body?: string;
    freshnessMode?: string | null;
    categoryDefaultFreshnessMode?: string | null;
  },
  now = new Date(),
): ArticleFreshness {
  const parsedDate =
    input.updatedDate instanceof Date ? input.updatedDate : new Date(input.updatedDate);
  const ageDays = Number.isNaN(parsedDate.getTime())
    ? 999
    : Math.max(0, Math.floor((now.getTime() - parsedDate.getTime()) / 86_400_000));

  const mode = normalizeFreshnessMode(input.freshnessMode);
  const categoryDefault = normalizeFreshnessMode(input.categoryDefaultFreshnessMode);
  const effectiveMode = mode !== 'auto' ? mode : categoryDefault;
  const isTimeSensitive =
    effectiveMode === 'time-sensitive'
      ? true
      : effectiveMode === 'evergreen'
        ? false
        : TIME_SENSITIVE_CATEGORIES.has(input.category.trim().toLowerCase()) ||
          hasTimeSensitiveClaims(input.body ?? '');

  const currentMaxDays = isTimeSensitive ? 90 : 180;
  const agingMaxDays = isTimeSensitive ? 180 : 365;
  const score = Math.max(
    0,
    Math.min(100, Math.round(((agingMaxDays - ageDays) / agingMaxDays) * 100)),
  );

  if (ageDays <= currentMaxDays) {
    return { status: 'current', score, ageDays, isTimeSensitive, mode, label: 'Current' };
  }
  if (ageDays <= agingMaxDays) {
    return { status: 'aging', score, ageDays, isTimeSensitive, mode, label: 'Check soon' };
  }
  return { status: 'stale', score, ageDays, isTimeSensitive, mode, label: 'Needs update' };
}

export function parseFreshnessFilter(value: string | null): FreshnessStatus | 'all' {
  return value === 'current' || value === 'aging' || value === 'stale' ? value : 'all';
}
