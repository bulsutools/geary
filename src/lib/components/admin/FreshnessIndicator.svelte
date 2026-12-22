<script lang="ts">
  import type { FreshnessStatus } from '#lib/freshness';

  const { freshness }: { freshness: { score: number; status: FreshnessStatus } } = $props();
  const styles = {
    current: 'text-emerald-800 [.dark_&]:text-emerald-300',
    aging: 'text-amber-800 [.dark_&]:text-amber-300',
    stale: 'text-brand-crimson',
  };
  const labels = { current: 'Current', aging: 'Aging', stale: 'Stale' };
</script>

<span class={`inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold tabular-nums ${styles[freshness.status]}`}>
  <span aria-hidden="true" class="size-1.5 rounded-full bg-current"></span>
  <span class="sr-only">{labels[freshness.status]} freshness, </span>{freshness.score}%
</span>
