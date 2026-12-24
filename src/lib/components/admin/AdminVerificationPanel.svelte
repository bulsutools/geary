<script lang="ts">
  import { enhance } from '$app/forms';
  import { freshnessLabel, type AdminFreshnessView } from '#lib/admin-freshness';
  import { REVIEW_FLAG_TRIGGERS } from '#lib/freshness';

  interface HistoryRow {
    id: string;
    verifiedAt: string;
    verifiedBy: string | null;
    verificationSource: string | null;
    note: string | null;
    actorLogin: string;
  }

  interface FlagRow {
    id: string;
    trigger: string;
    note: string | null;
    createdAt: string;
  }

  interface Review {
    verifiedBy: string | null;
    verificationSource: string | null;
    validUntil: string | null;
    volatility: string;
    reviewIntervalDays: number | null;
    verificationStatus: string;
    freshness: {
      freshnessScore: number | null;
      classification: AdminFreshnessView['classification'];
      reviewStatus: AdminFreshnessView['status'];
      lastVerifiedAt: string | null;
      nextReviewAt: string | null;
      daysUntilReview: number | null;
      reviewIntervalDays: number | null;
    };
    history: HistoryRow[];
    flags: FlagRow[];
  }

  const { review, verifyAction = '?/verify', configureAction = '?/configureReview', flagAction = '?/flagReview', resolveAction = '?/resolveFlag' }: {
    review: Review;
    verifyAction?: string;
    configureAction?: string;
    flagAction?: string;
    resolveAction?: string;
  } = $props();

  const view = $derived({
    score: review.freshness.freshnessScore == null ? null : Math.round(review.freshness.freshnessScore),
    status: review.freshness.reviewStatus,
    classification: review.freshness.classification,
  });
</script>

<section class="space-y-4 rounded-xl border border-border-subtle bg-surface-card p-4" aria-labelledby="verification-heading">
  <div>
    <h2 id="verification-heading" class="font-heading text-base font-semibold text-ink-primary">Verification and review</h2>
    <p class="mt-1 text-xs text-ink-secondary">Freshness measures how recently this record was verified against its review interval. It is a maintenance signal, not a measure of accuracy.</p>
  </div>

  <dl class="grid gap-2 text-sm sm:grid-cols-2">
    <div><dt class="text-xs text-ink-secondary">Review state</dt><dd class="font-medium text-ink-primary">{freshnessLabel(view)}{view.score == null ? '' : ` · ${view.score}`}</dd></div>
    <div><dt class="text-xs text-ink-secondary">Last verified</dt><dd class="font-medium text-ink-primary">{review.freshness.lastVerifiedAt?.slice(0, 10) ?? 'Not recorded'}</dd></div>
    <div><dt class="text-xs text-ink-secondary">Next review</dt><dd class="font-medium text-ink-primary">{review.freshness.nextReviewAt?.slice(0, 10) ?? '—'}</dd></div>
    <div><dt class="text-xs text-ink-secondary">Maintainer</dt><dd class="font-medium text-ink-primary">{review.verifiedBy ?? 'None recorded'}</dd></div>
  </dl>

  <form method="POST" action={verifyAction} use:enhance class="grid gap-2 sm:grid-cols-[1fr_auto]">
    <label class="grid gap-1 text-xs text-ink-secondary">Verification evidence
      <input name="verificationSource" value={review.verificationSource ?? ''} class="h-10 rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" placeholder="Official source or note" />
    </label>
    <label class="grid gap-1 text-xs text-ink-secondary sm:col-span-2">Note
      <input name="note" class="h-10 rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
    </label>
    <button type="submit" class="h-10 cursor-pointer rounded-lg bg-brand-crimson-solid px-3 text-sm font-semibold text-white sm:col-start-2 sm:row-start-1">Verify without editing</button>
  </form>

  <form method="POST" action={configureAction} use:enhance class="grid gap-2 sm:grid-cols-2">
    <label class="grid gap-1 text-xs text-ink-secondary">Volatility
      <select name="volatility" class="h-10 rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary">
        {#each [['very-high', 'Very high · 14 days'], ['high', 'High · 30 days'], ['moderate', 'Moderate · 90 days'], ['low', 'Low · 180 days'], ['very-low', 'Very low · 365 days'], ['static', 'Static · no time decay']] as option}
          <option value={option[0]} selected={review.volatility === option[0]}>{option[1]}</option>
        {/each}
      </select>
    </label>
    <label class="grid gap-1 text-xs text-ink-secondary">Review interval override (days)
      <input name="reviewIntervalDays" type="number" min="1" max="3650" value={review.reviewIntervalDays ?? ''} class="h-10 rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
    </label>
    <label class="grid gap-1 text-xs text-ink-secondary">Valid until
      <input name="validUntil" type="date" value={review.validUntil?.slice(0, 10) ?? ''} class="h-10 rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
    </label>
    <label class="grid gap-1 text-xs text-ink-secondary">Reliability status
      <select name="verificationStatus" class="h-10 rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary">
        {#each [['verified', 'Verified'], ['unverified', 'Unverified'], ['outdated', 'Confirmed outdated'], ['expired', 'Expired'], ['superseded', 'Superseded'], ['disputed', 'Disputed']] as option}
          <option value={option[0]} selected={review.verificationStatus === option[0]}>{option[1]}</option>
        {/each}
      </select>
    </label>
    <button type="submit" class="h-10 cursor-pointer rounded-lg border border-border-strong px-3 text-sm font-semibold text-ink-primary sm:col-span-2">Save review settings</button>
  </form>

  <form method="POST" action={flagAction} use:enhance class="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
    <label class="grid gap-1 text-xs text-ink-secondary">Flag for review
      <select name="trigger" class="h-10 rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary">
        {#each REVIEW_FLAG_TRIGGERS as trigger}
          <option value={trigger}>{trigger.replaceAll('-', ' ')}</option>
        {/each}
      </select>
    </label>
    <label class="grid gap-1 text-xs text-ink-secondary">Flag note
      <input name="note" class="h-10 rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
    </label>
    <button type="submit" class="mt-5 h-10 cursor-pointer rounded-lg border border-border-strong px-3 text-sm font-semibold text-ink-primary">Add flag</button>
  </form>

  {#if review.flags.length}
    <ul class="space-y-2">
      {#each review.flags as flag (flag.id)}
        <li class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-subtle px-3 py-2 text-sm">
          <span><strong class="capitalize">{flag.trigger.replaceAll('-', ' ')}</strong>{flag.note ? ` · ${flag.note}` : ''}</span>
          <form method="POST" action={resolveAction} use:enhance>
            <input type="hidden" name="flagId" value={flag.id} />
            <button type="submit" class="cursor-pointer text-sm font-medium text-brand-crimson hover:underline">Resolve</button>
          </form>
        </li>
      {/each}
    </ul>
  {/if}

  {#if review.history.length}
    <div>
      <h3 class="text-sm font-semibold text-ink-primary">Verification history</h3>
      <ul class="mt-2 space-y-1 text-xs text-ink-secondary">
        {#each review.history as entry (entry.id)}
          <li>{entry.verifiedAt.slice(0, 10)} · {entry.verifiedBy ?? entry.actorLogin}{entry.verificationSource ? ` · ${entry.verificationSource}` : ''}{entry.note ? ` · ${entry.note}` : ''}</li>
        {/each}
      </ul>
    </div>
  {/if}
</section>
