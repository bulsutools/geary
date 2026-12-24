<script lang="ts">
  import { freshnessLabel, type AdminFreshnessView } from '#lib/admin-freshness';

  const { freshness }: { freshness: AdminFreshnessView } = $props();
  const tone = $derived(
    freshness.status === 'outdated' || freshness.status === 'expired' || freshness.status === 'superseded' || freshness.status === 'disputed' || freshness.classification === 'critical' || freshness.classification === 'high-priority'
      ? 'text-brand-crimson'
      : freshness.classification === 'review-required' || freshness.classification === 'upcoming' || freshness.classification === 'unverified'
        ? 'text-amber-800 [.dark_&]:text-amber-300'
        : 'text-emerald-800 [.dark_&]:text-emerald-300',
  );
</script>

<span class={`inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold tabular-nums ${tone}`}>
  <span aria-hidden="true" class="size-1.5 rounded-full bg-current"></span>
  <span class="sr-only">{freshnessLabel(freshness)}. </span>
  {freshness.score == null ? freshnessLabel(freshness) : `${freshness.score} · ${freshnessLabel(freshness)}`}
</span>
