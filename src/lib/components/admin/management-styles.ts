export const control = 'h-11 max-w-full cursor-pointer rounded-lg border border-border-strong bg-surface-card px-3 text-sm text-ink-primary';
export const primaryAction = 'inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg bg-brand-crimson-solid px-4 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-65';
export const secondaryAction = 'inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-border-strong bg-surface-card px-4 text-sm font-semibold text-ink-primary hover:bg-surface-subtle';
export const recordLink = 'font-semibold text-ink-primary hover:text-brand-crimson hover:underline underline-offset-2';

const adminDateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});

export function formatAdminDate(iso: string): string {
  const parsed = new Date(iso.includes('T') ? iso : `${iso}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? iso : adminDateFormatter.format(parsed);
}
