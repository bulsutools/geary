export type ReviewDomain = 'guide' | 'document' | 'directory' | 'calendar' | 'map';

export const DEFAULT_REVIEW_INTERVAL_DAYS: Record<ReviewDomain, number> = {
  calendar: 120,
  directory: 180,
  document: 180,
  guide: 365,
  map: 365,
};

export const PUBLIC_STALE_DAYS = 365;

export type FreshnessStatus = 'verified' | 'due' | 'unverified';

export type FreshnessInfo = {
  status: FreshnessStatus;
  verifiedAt: string | null;
  referenceDate: string;
  intervalDays: number;
  ageDays: number;
  needsReview: boolean;
  isStalePublic: boolean;
  nextReviewDate: string | null;
};

function parseIsoDay(value: string): number | null {
  const day = value.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const ms = Date.parse(`${day}T00:00:00Z`);
  return Number.isFinite(ms) ? ms : null;
}

export function todayManilaIso(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(now);
}

export function addDaysIso(isoDate: string, days: number): string | null {
  const ms = parseIsoDay(isoDate);
  if (ms === null) return null;
  return new Date(ms + days * 86_400_000).toISOString().slice(0, 10);
}

export function evaluateFreshness(input: {
  verifiedAt?: string | null;
  updatedDate: string;
  intervalDays?: number;
  domain?: ReviewDomain;
  today?: string;
}): FreshnessInfo {
  const intervalDays = Math.max(
    1,
    input.intervalDays ?? DEFAULT_REVIEW_INTERVAL_DAYS[input.domain ?? 'guide'],
  );
  const today = input.today ?? todayManilaIso();
  const verifiedAt = input.verifiedAt && parseIsoDay(input.verifiedAt) !== null
    ? input.verifiedAt.slice(0, 10)
    : null;
  const referenceDate = verifiedAt ?? input.updatedDate.slice(0, 10);

  const todayMs = parseIsoDay(today);
  const refMs = parseIsoDay(referenceDate);
  const ageDays = todayMs !== null && refMs !== null
    ? Math.max(0, Math.floor((todayMs - refMs) / 86_400_000))
    : 0;

  const needsReview = ageDays > intervalDays;
  const isStalePublic = ageDays > PUBLIC_STALE_DAYS;
  const status: FreshnessStatus = !verifiedAt
    ? (needsReview ? 'due' : 'unverified')
    : (needsReview ? 'due' : 'verified');

  return {
    status,
    verifiedAt,
    referenceDate,
    intervalDays,
    ageDays,
    needsReview,
    isStalePublic,
    nextReviewDate: verifiedAt ? addDaysIso(verifiedAt, intervalDays) : addDaysIso(referenceDate, intervalDays),
  };
}
