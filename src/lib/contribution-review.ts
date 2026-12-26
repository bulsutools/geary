export const contributionStatusLabels = {
  new: 'New',
  'in-review': 'In review',
  resolved: 'Resolved',
} as const;

export const contributionStatuses = ['new', 'in-review', 'resolved'] as const satisfies readonly (keyof typeof contributionStatusLabels)[];
type ContributionStatus = (typeof contributionStatuses)[number];

export const contributionTypeLabels: Record<string, string> = {
  correction: 'Correction',
  topic: 'Topic suggestion',
  draft: 'Article draft',
  source: 'Source',
};

export const contributionStatusStyles: Record<ContributionStatus, string> = {
  new: 'bg-brand-crimson-wash text-brand-crimson',
  'in-review': 'bg-amber-500/15 text-amber-800 [.dark_&]:text-amber-200',
  resolved: 'bg-emerald-500/15 text-emerald-800 [.dark_&]:text-emerald-200',
};

export const contributionInbox = '/admin/contributions';

export function contributionFilter(value: string | null): ContributionStatus | 'all' {
  return contributionStatuses.find((status) => status === value) ?? 'all';
}

export function contributionInboxHref(value: string | null, deleted = false) {
  const filter = contributionFilter(value);
  const query = new URLSearchParams();
  if (filter !== 'all') query.set('status', filter);
  if (deleted) query.set('deleted', '1');
  return query.size ? `${contributionInbox}?${query}` : contributionInbox;
}

export type ParsedContributionMessage = {
  domain?: string;
  title?: string;
  href?: string | null;
  improvement?: string;
  body: string;
};

/** Parse the structured header block emitted by public "Suggest an edit" forms. */
export function parseContributionMessage(raw: string): ParsedContributionMessage {
  const normalized = raw.replace(/\r\n/g, '\n');
  const splitIndex = normalized.indexOf('\n\n');
  if (splitIndex < 0) return { body: raw };
  const [target, slug, path, improvement, ...extra] = normalized.slice(0, splitIndex).split('\n');
  const match = target?.match(/^(Student guide|Document|Campus map|Academic calendar|Directory): (.+)$/);
  if (
    !match ||
    extra.length ||
    !slug?.includes(' slug: ') ||
    !path?.startsWith('Page path: ') ||
    !improvement?.startsWith('Improvement: ')
  ) {
    return { body: raw };
  }

  const href = path.slice('Page path: '.length);
  return {
    domain: match[1],
    title: match[2],
    href: /^\/(?:guides|documents|directories|map|calendar)(?:[/?#]|$)/.test(href) ? href : null,
    improvement: improvement.slice('Improvement: '.length),
    body: normalized.slice(splitIndex + 2).trim(),
  };
}
