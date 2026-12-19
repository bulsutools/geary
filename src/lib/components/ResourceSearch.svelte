<script lang="ts">
  let { query = $bindable(''), resource }: { query?: string; resource: string } = $props();
</script>

<div role="search" aria-label={`Search ${resource}`} class="relative mb-6">
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" class="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted">
    <circle cx="10.5" cy="10.5" r="6.5" />
    <path d="m16 16 4 4" />
  </svg>
  <input type="search" bind:value={query} placeholder={`Search ${resource}...`} aria-label={`Search ${resource}`} class="h-11 w-full rounded-lg border border-border-strong bg-surface-card pr-3.5 pl-10 text-base text-ink-primary placeholder:text-ink-muted focus:border-brand-crimson focus:outline-none focus:ring-2 focus:ring-brand-crimson/20 sm:text-sm" />
</div>
