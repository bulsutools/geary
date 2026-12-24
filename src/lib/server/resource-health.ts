import { eq } from 'drizzle-orm';
import {
  calculateFreshness,
  defaultVolatilityForGuide,
  defaultVolatilityForResource,
  isConsequentialGuide,
  type FreshnessResourceType,
  type ReviewClassification,
  type ReviewStatus,
} from '#lib/freshness';
import { getDb, type DbEnv } from '#lib/server/db';
import {
  articles,
  calendarEvents,
  categorySettings,
  directoryCollections,
  documents,
  mapLocations,
  reviewFlags,
} from '#lib/server/db/schema';
import { adminFreshnessView } from '#lib/server/repositories/admin/verification';

export interface HealthResource {
  type: FreshnessResourceType;
  id: string;
  title: string;
  href: string;
  reviewHref: string;
  category: string;
  maintainer: string | null;
  lastVerifiedAt: string | null;
  nextReviewAt: string | null;
  daysOverdue: number | null;
  daysUntilReview: number | null;
  freshnessScore: number | null;
  classification: ReviewClassification;
  reviewStatus: ReviewStatus;
  verificationStatus: string;
  staticExempt: boolean;
  openFlags: number;
  flagTriggers: string[];
  priority: number;
  impact: number;
}

const TYPE_LABEL: Record<FreshnessResourceType, string> = {
  guide: 'Student guide',
  document: 'Document',
  directory: 'Directory',
  calendar_event: 'Calendar event',
  map_location: 'Map location',
};

function editorHref(type: FreshnessResourceType, id: string) {
  if (type === 'guide') return '/admin/articles/' + encodeURIComponent(id);
  if (type === 'document') return '/admin/documents/' + encodeURIComponent(id);
  if (type === 'directory') return '/admin/directories/' + encodeURIComponent(id);
  if (type === 'calendar_event') return '/admin/calendar?' + new URLSearchParams({ event: id });
  const split = id.indexOf('::');
  if (split > 0) {
    return '/admin/map?' + new URLSearchParams({ building: id.slice(0, split), location: id.slice(split + 2) });
  }
  return '/admin/map';
}

export function reviewHref(type: FreshnessResourceType, id: string) {
  return '/admin/review/' + type + '/' + encodeURIComponent(id);
}

function impactScore(type: FreshnessResourceType, category: string) {
  if (type === 'document') return 3;
  if (type === 'calendar_event') return category === 'holiday' ? 1 : 3;
  if (type === 'guide' && isConsequentialGuide(category)) return 3;
  if (type === 'directory') return 2;
  return 1;
}

export function maintenancePriority(resource: Pick<HealthResource, 'reviewStatus' | 'verificationStatus' | 'impact' | 'openFlags' | 'daysOverdue' | 'freshnessScore'>) {
  const confirmed = ['outdated', 'expired', 'superseded', 'disputed'].includes(resource.reviewStatus)
    || ['outdated', 'expired', 'superseded', 'disputed'].includes(resource.verificationStatus);
  const overdue = Math.max(0, resource.daysOverdue ?? 0);
  const scoreGap = resource.freshnessScore == null ? 40 : 100 - resource.freshnessScore;
  return (confirmed ? 1000 : 0) + resource.impact * 100 + resource.openFlags * 40 + overdue * 2 + scoreGap;
}

function emptyCounts() {
  return {
    fresh: 0,
    upcoming: 0,
    'review-required': 0,
    'high-priority': 0,
    critical: 0,
    unverified: 0,
    static: 0,
    outdated: 0,
    expired: 0,
    flagged: 0,
    approaching: 0,
    overdue: 0,
  };
}

export async function loadResourceHealth(env?: DbEnv, now = new Date()) {
  const db = await getDb(env);
  const [guides, docs, collections, events, locations, flags, settings] = await Promise.all([
    db.select().from(articles),
    db.select().from(documents),
    db.select().from(directoryCollections),
    db.select().from(calendarEvents),
    db.select().from(mapLocations),
    db.select().from(reviewFlags).where(eq(reviewFlags.status, 'open')),
    db.select().from(categorySettings),
  ]);
  const defaults = new Map(settings.map((row) => [row.slug, row.defaultFreshnessMode]));
  const flagsByResource = new Map<string, string[]>();
  for (const flag of flags) {
    const key = flag.resourceType + ':' + flag.resourceId;
    flagsByResource.set(key, [...(flagsByResource.get(key) ?? []), flag.trigger]);
  }

  const rows: HealthResource[] = [];
  const push = (
    type: FreshnessResourceType,
    id: string,
    title: string,
    category: string,
    row: {
      lastVerifiedAt: string | null;
      verifiedBy: string | null;
      reviewIntervalDays: number | null;
      volatility: string | null;
      verificationStatus: string;
      validUntil: string | null;
      verificationSource: string | null;
      freshnessMode?: string | null;
      body?: string | null;
    },
    fallback = defaultVolatilityForResource(type),
  ) => {
    const freshness = calculateFreshness(row, { fallbackVolatility: fallback, now });
    const open = flagsByResource.get(type + ':' + id) ?? [];
    const resource: HealthResource = {
      type,
      id,
      title,
      href: editorHref(type, id),
      reviewHref: reviewHref(type, id),
      category,
      maintainer: row.verifiedBy,
      lastVerifiedAt: freshness.lastVerifiedAt,
      nextReviewAt: freshness.nextReviewAt,
      daysOverdue: freshness.daysOverdue,
      daysUntilReview: freshness.daysUntilReview,
      freshnessScore: freshness.freshnessScore,
      classification: freshness.classification,
      reviewStatus: freshness.reviewStatus,
      verificationStatus: freshness.verificationStatus,
      staticExempt: freshness.staticExempt,
      openFlags: open.length,
      flagTriggers: open,
      impact: impactScore(type, category),
      priority: 0,
    };
    resource.priority = maintenancePriority(resource);
    rows.push(resource);
  };

  for (const row of guides) {
    push('guide', row.slug, row.title, row.category, row, defaultVolatilityForGuide({
      freshnessMode: row.freshnessMode,
      category: row.category,
      categoryDefaultFreshnessMode: defaults.get(row.category),
      body: row.body,
    }));
  }
  for (const row of docs) push('document', row.slug, row.name, row.category, row);
  for (const row of collections) push('directory', row.slug, row.title, 'directory', row);
  for (const row of events) {
    if (row.lifecycle === 'archived') continue;
    push('calendar_event', row.id, row.title, row.category, row);
  }
  for (const row of locations) push('map_location', row.id, row.name, row.category, row);

  const byType = (['guide', 'document', 'directory', 'calendar_event', 'map_location'] as const).map((type) => {
    const group = rows.filter((row) => row.type === type);
    const scored = group.filter((row) => row.freshnessScore != null && !row.staticExempt);
    const counts = emptyCounts();
    for (const row of group) {
      counts[row.classification as keyof typeof counts] = (counts[row.classification as keyof typeof counts] ?? 0) + 1;
      if (row.reviewStatus === 'outdated' || row.verificationStatus === 'outdated') counts.outdated++;
      if (row.reviewStatus === 'expired' || row.verificationStatus === 'expired') counts.expired++;
      if (row.openFlags) counts.flagged++;
      if ((row.daysUntilReview ?? 1) >= 0 && (row.daysUntilReview ?? 99) <= 14 && row.freshnessScore != null) counts.approaching++;
      if ((row.daysOverdue ?? 0) > 0) counts.overdue++;
    }
    return {
      type,
      label: TYPE_LABEL[type],
      total: group.length,
      average: scored.length ? scored.reduce((sum, row) => sum + (row.freshnessScore ?? 0), 0) / scored.length : null,
      scored: scored.length,
      ...counts,
    };
  });

  const scored = rows.filter((row) => row.freshnessScore != null && !row.staticExempt);
  return {
    generatedAt: now.toISOString(),
    average: scored.length ? scored.reduce((sum, row) => sum + (row.freshnessScore ?? 0), 0) / scored.length : null,
    scored: scored.length,
    total: rows.length,
    unverified: rows.filter((row) => row.classification === 'unverified').length,
    static: rows.filter((row) => row.staticExempt).length,
    approaching: rows.filter((row) => (row.daysUntilReview ?? -1) >= 0 && (row.daysUntilReview ?? 99) <= 14 && row.freshnessScore != null).length,
    overdue: rows.filter((row) => (row.daysOverdue ?? 0) > 0).length,
    critical: rows.filter((row) => row.classification === 'critical').length,
    outdated: rows.filter((row) => row.reviewStatus === 'outdated' || row.verificationStatus === 'outdated').length,
    expired: rows.filter((row) => row.reviewStatus === 'expired' || row.verificationStatus === 'expired').length,
    flagged: rows.filter((row) => row.openFlags > 0).length,
    distribution: {
      fresh: rows.filter((row) => row.classification === 'fresh').length,
      upcoming: rows.filter((row) => row.classification === 'upcoming').length,
      reviewRequired: rows.filter((row) => row.classification === 'review-required').length,
      highPriority: rows.filter((row) => row.classification === 'high-priority').length,
      critical: rows.filter((row) => row.classification === 'critical').length,
    },
    byType,
    queue: rows.sort((a, b) => b.priority - a.priority || a.title.localeCompare(b.title)),
  };
}

export function filterHealthQueue(
  queue: HealthResource[],
  input: { query?: string; type?: string; status?: string; sort?: string; page?: number; pageSize?: number },
) {
  const query = input.query?.trim().toLowerCase() ?? '';
  const filtered = queue.filter((row) => {
    if (input.type && input.type !== 'all' && row.type !== input.type) return false;
    if (input.status && input.status !== 'all') {
      if (input.status === 'flagged' && row.openFlags === 0) return false;
      if (input.status === 'overdue' && !(row.daysOverdue && row.daysOverdue > 0)) return false;
      if (input.status === 'approaching' && !((row.daysUntilReview ?? -1) >= 0 && (row.daysUntilReview ?? 99) <= 14)) return false;
      if (!['flagged', 'overdue', 'approaching', 'all'].includes(input.status)
        && row.reviewStatus !== input.status && row.classification !== input.status) return false;
    }
    if (!query) return true;
    return row.title.toLowerCase().includes(query) || row.id.toLowerCase().includes(query) || row.category.toLowerCase().includes(query);
  });
  const sorted = [...filtered].sort((a, b) => {
    if (input.sort === 'freshness') return (a.freshnessScore ?? 101) - (b.freshnessScore ?? 101) || b.priority - a.priority;
    if (input.sort === 'overdue') return (b.daysOverdue ?? -1) - (a.daysOverdue ?? -1) || b.priority - a.priority;
    if (input.sort === 'title') return a.title.localeCompare(b.title);
    return b.priority - a.priority || a.title.localeCompare(b.title);
  });
  const pageSize = Math.min(50, Math.max(1, input.pageSize ?? 20));
  const page = Math.max(0, input.page ?? 0);
  return {
    total: sorted.length,
    page,
    pageSize,
    rows: sorted.slice(page * pageSize, page * pageSize + pageSize),
  };
}

export { adminFreshnessView };
