export type FreshnessMode = 'auto' | 'time-sensitive' | 'evergreen';

export type Volatility = 'very-high' | 'high' | 'moderate' | 'low' | 'very-low' | 'static';

export type VerificationStatus =
  | 'unverified'
  | 'verified'
  | 'outdated'
  | 'expired'
  | 'superseded'
  | 'disputed';

export type ReviewClassification =
  | 'fresh'
  | 'upcoming'
  | 'review-required'
  | 'high-priority'
  | 'critical'
  | 'unverified'
  | 'static';

export type ReviewStatus = ReviewClassification | 'outdated' | 'expired' | 'superseded' | 'disputed';

export type FreshnessResourceType = 'guide' | 'document' | 'directory' | 'calendar_event' | 'map_location';

export const VOLATILITY_INTERVAL_DAYS: Record<Exclude<Volatility, 'static'>, number> = {
  'very-high': 14,
  high: 30,
  moderate: 90,
  low: 180,
  'very-low': 365,
};

export const REVIEW_CLASSIFICATION_LABELS: Record<ReviewClassification, string> = {
  fresh: 'Fresh',
  upcoming: 'Upcoming review',
  'review-required': 'Review required',
  'high-priority': 'High-priority review',
  critical: 'Critical review',
  unverified: 'Unverified',
  static: 'Static',
};

export const VERIFICATION_STATUS_LABELS: Record<VerificationStatus, string> = {
  unverified: 'Unverified',
  verified: 'Verified',
  outdated: 'Confirmed outdated',
  expired: 'Expired',
  superseded: 'Superseded',
  disputed: 'Disputed',
};

export const REVIEW_FLAG_TRIGGERS = [
  'reported-inaccuracy',
  'source-change',
  'superseding-policy',
  'expiration',
  'dependency-change',
  'source-unavailable',
] as const;

export type ReviewFlagTrigger = (typeof REVIEW_FLAG_TRIGGERS)[number];

export interface FreshnessRecord {
  lastVerifiedAt?: string | Date | null;
  verifiedBy?: string | null;
  reviewIntervalDays?: number | null;
  volatility?: string | null;
  verificationStatus?: string | null;
  validUntil?: string | Date | null;
  verificationSource?: string | null;
}

export interface FreshnessResult {
  freshnessScore: number | null;
  classification: ReviewClassification;
  reviewStatus: ReviewStatus;
  verificationStatus: VerificationStatus;
  reviewIntervalDays: number | null;
  volatility: Volatility;
  lastVerifiedAt: string | null;
  nextReviewAt: string | null;
  daysUntilReview: number | null;
  daysOverdue: number | null;
  daysSinceVerification: number | null;
  validUntil: string | null;
  staticExempt: boolean;
}

const VOLATILITIES = new Set<Volatility>(['very-high', 'high', 'moderate', 'low', 'very-low', 'static']);
const VERIFICATION_STATUSES = new Set<VerificationStatus>([
  'unverified',
  'verified',
  'outdated',
  'expired',
  'superseded',
  'disputed',
]);

const TIME_SENSITIVE_CATEGORIES = new Set(['enrollment', 'scholarships', 'documents', 'academics']);

const TIME_SENSITIVE_CLAIM_PATTERNS = [
  /₱|PHP\b|\b\d[\d,]*(?:\.\d+)?\s*(?:pesos?|php)\b/i,
  /\b(?:deadline|due (?:by|date|on)|apply (?:by|before|until|no later than)|submission (?:deadline|date|is due)|cut-?off|last day to)\b/i,
  /\b(?:as of|effective (?:as of|from|on)|starting (?:on|from|in)|beginning (?:on|from)|from AY|A\.Y\.\s*20\d\d)\b/i,
];

export function normalizeFreshnessMode(raw?: string | null): FreshnessMode {
  if (raw === 'time-sensitive' || raw === 'evergreen') return raw;
  return 'auto';
}

export function normalizeVolatility(raw?: string | null): Volatility | null {
  return raw && VOLATILITIES.has(raw as Volatility) ? (raw as Volatility) : null;
}

export function normalizeVerificationStatus(raw?: string | null): VerificationStatus {
  return raw && VERIFICATION_STATUSES.has(raw as VerificationStatus) ? (raw as VerificationStatus) : 'unverified';
}

export function hasTimeSensitiveClaims(body: string): boolean {
  return TIME_SENSITIVE_CLAIM_PATTERNS.some((re) => re.test(body));
}

export function defaultVolatilityForGuide(input: {
  freshnessMode?: string | null;
  category?: string | null;
  categoryDefaultFreshnessMode?: string | null;
  body?: string | null;
}): Volatility {
  const mode = normalizeFreshnessMode(input.freshnessMode);
  const categoryDefault = normalizeFreshnessMode(input.categoryDefaultFreshnessMode);
  const effective = mode !== 'auto' ? mode : categoryDefault;
  if (effective === 'evergreen') return 'low';
  if (effective === 'time-sensitive') return 'moderate';
  const category = input.category?.trim().toLowerCase() ?? '';
  if (TIME_SENSITIVE_CATEGORIES.has(category) || hasTimeSensitiveClaims(input.body ?? '')) return 'moderate';
  return 'low';
}

export function defaultVolatilityForResource(type: FreshnessResourceType): Volatility {
  if (type === 'document' || type === 'calendar_event') return 'high';
  if (type === 'directory' || type === 'map_location') return 'low';
  return 'moderate';
}

export function resolveReviewIntervalDays(record: FreshnessRecord, fallback: Volatility): number | null {
  const volatility = normalizeVolatility(record.volatility) ?? fallback;
  if (volatility === 'static') return null;
  if (typeof record.reviewIntervalDays === 'number' && Number.isFinite(record.reviewIntervalDays) && record.reviewIntervalDays > 0) {
    return Math.round(record.reviewIntervalDays);
  }
  return VOLATILITY_INTERVAL_DAYS[volatility];
}

function parseInstant(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function isoDate(date: Date): string {
  return date.toISOString();
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 86_400_000);
}

export function classifyFreshnessScore(score: number): ReviewClassification {
  if (score > 75) return 'fresh';
  if (score > 50) return 'upcoming';
  if (score > 25) return 'review-required';
  if (score > 0) return 'high-priority';
  return 'critical';
}

export function calculateFreshness(
  record: FreshnessRecord,
  options: { fallbackVolatility?: Volatility; now?: Date } = {},
): FreshnessResult {
  const now = options.now ?? new Date();
  const volatility = normalizeVolatility(record.volatility) ?? options.fallbackVolatility ?? 'moderate';
  const verificationStatus = normalizeVerificationStatus(record.verificationStatus);
  const interval = resolveReviewIntervalDays({ ...record, volatility }, volatility);
  const verifiedAt = parseInstant(record.lastVerifiedAt);
  const validUntilDate = parseInstant(record.validUntil);
  const validUntil = validUntilDate ? isoDate(validUntilDate) : null;
  const expiredByDate = Boolean(validUntilDate && validUntilDate.getTime() < now.getTime());

  let freshnessScore: number | null = null;
  let classification: ReviewClassification = 'unverified';
  let daysSinceVerification: number | null = null;
  let nextReviewAt: string | null = null;
  let daysUntilReview: number | null = null;
  let daysOverdue: number | null = null;

  if (volatility === 'static') {
    classification = verifiedAt || record.verifiedBy?.trim() ? 'static' : 'unverified';
  } else if (verifiedAt && interval) {
    daysSinceVerification = Math.max(0, Math.floor((now.getTime() - verifiedAt.getTime()) / 86_400_000));
    freshnessScore = Math.max(0, Math.min(100, 100 - 50 * (daysSinceVerification / interval)));
    classification = classifyFreshnessScore(freshnessScore);
    const next = addDays(verifiedAt, interval);
    nextReviewAt = isoDate(next);
    daysUntilReview = interval - daysSinceVerification;
    daysOverdue = daysUntilReview < 0 ? Math.abs(daysUntilReview) : 0;
  }

  let reviewStatus: ReviewStatus = classification;
  if (verificationStatus === 'outdated' || verificationStatus === 'expired' || verificationStatus === 'superseded' || verificationStatus === 'disputed') {
    reviewStatus = verificationStatus;
  }
  else if (expiredByDate) reviewStatus = 'expired';

  return {
    freshnessScore,
    classification,
    reviewStatus,
    verificationStatus: expiredByDate && verificationStatus === 'verified' ? 'expired' : verificationStatus,
    reviewIntervalDays: interval,
    volatility,
    lastVerifiedAt: verifiedAt ? isoDate(verifiedAt) : null,
    nextReviewAt,
    daysUntilReview,
    daysOverdue,
    daysSinceVerification,
    validUntil,
    staticExempt: volatility === 'static',
  };
}

export function parseFreshnessFilter(value: string | null): ReviewClassification | ReviewStatus | 'all' {
  if (
    value === 'fresh' ||
    value === 'upcoming' ||
    value === 'review-required' ||
    value === 'high-priority' ||
    value === 'critical' ||
    value === 'unverified' ||
    value === 'static' ||
    value === 'outdated' ||
    value === 'expired' ||
    value === 'superseded' ||
    value === 'disputed'
  ) {
    return value;
  }
  return 'all';
}

export type PublicVerificationKind = 'verified' | 'pending' | 'outdated' | 'expired' | 'superseded' | 'disputed';

export interface PublicVerificationChip {
  kind: PublicVerificationKind;
  label: string;
}

export function publicVerificationChip(input: {
  reviewStatus: ReviewStatus;
  verificationStatus: VerificationStatus;
  hasRecordedVerification: boolean;
  verifiedBy?: string | null;
}): PublicVerificationChip {
  if (input.reviewStatus === 'outdated' || input.verificationStatus === 'outdated') {
    return { kind: 'outdated', label: 'Confirmed outdated' };
  }
  if (input.reviewStatus === 'expired' || input.verificationStatus === 'expired') {
    return { kind: 'expired', label: 'Expired' };
  }
  if (input.reviewStatus === 'superseded' || input.verificationStatus === 'superseded') {
    return { kind: 'superseded', label: 'Superseded' };
  }
  if (input.reviewStatus === 'disputed' || input.verificationStatus === 'disputed') {
    return { kind: 'disputed', label: 'Disputed' };
  }
  if (input.hasRecordedVerification) {
    const name = input.verifiedBy?.trim();
    return { kind: 'verified', label: name ? `Verified by ${name}` : 'Verified' };
  }
  return { kind: 'pending', label: 'Verification pending' };
}

export function isConsequentialGuide(category: string): boolean {
  return TIME_SENSITIVE_CATEGORIES.has(category.trim().toLowerCase());
}
