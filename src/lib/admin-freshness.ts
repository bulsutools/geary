import {
  calculateFreshness,
  REVIEW_CLASSIFICATION_LABELS,
  VERIFICATION_STATUS_LABELS,
  type FreshnessRecord,
  type ReviewClassification,
  type ReviewStatus,
  type Volatility,
} from '#lib/freshness';

export interface AdminFreshnessView {
  score: number | null;
  status: ReviewStatus;
  classification: ReviewClassification;
}

export const FRESHNESS_FILTER_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'all', label: 'All review states' },
  { value: 'fresh', label: 'Fresh' },
  { value: 'upcoming', label: 'Upcoming review' },
  { value: 'review-required', label: 'Review required' },
  { value: 'high-priority', label: 'High-priority review' },
  { value: 'critical', label: 'Critical review' },
  { value: 'unverified', label: 'Unverified' },
  { value: 'static', label: 'Static' },
  { value: 'outdated', label: 'Confirmed outdated' },
  { value: 'expired', label: 'Expired' },
  { value: 'superseded', label: 'Superseded' },
  { value: 'disputed', label: 'Disputed' },
];

export function freshnessLabel(freshness: AdminFreshnessView) {
  if (freshness.status === 'outdated' || freshness.status === 'expired' || freshness.status === 'superseded' || freshness.status === 'disputed') {
    return VERIFICATION_STATUS_LABELS[freshness.status];
  }
  return REVIEW_CLASSIFICATION_LABELS[freshness.classification];
}

export function freshnessSortValue(freshness: AdminFreshnessView) {
  return freshness.score ?? -1;
}

export function matchesFreshnessFilter(freshness: AdminFreshnessView, filter: string) {
  return filter === 'all' || freshness.status === filter || freshness.classification === filter;
}

export function adminFreshnessFromRecord(record: FreshnessRecord, fallbackVolatility: Volatility): AdminFreshnessView {
  const result = calculateFreshness(record, { fallbackVolatility });
  return {
    score: result.freshnessScore == null ? null : Math.round(result.freshnessScore),
    status: result.reviewStatus,
    classification: result.classification,
  };
}
