<script lang="ts">
  let { query = $bindable(''), sort = $bindable('updated'), resource }: { query?: string; sort?: string; resource: string } = $props();
</script>

<div class="mb-6 flex flex-wrap gap-3 sm:flex-nowrap">
<div role="search" aria-label={`Search ${resource}`} class="relative min-w-0 flex-1 basis-48">
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" class="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted">
    <circle cx="10.5" cy="10.5" r="6.5" />
    <path d="m16 16 4 4" />
  </svg>
  <input type="search" bind:value={query} placeholder={`Search ${resource}...`} aria-label={`Search ${resource}`} class="h-11 w-full rounded-lg border border-border-strong bg-surface-card pr-3.5 pl-10 text-base text-ink-primary placeholder:text-ink-muted focus:border-brand-crimson focus:outline-none focus:ring-2 focus:ring-brand-crimson/20 sm:text-sm" />
</div>

  <select bind:value={sort} aria-label={`Sort ${resource}`} class="h-11 rounded-lg border border-border-strong bg-surface-card px-3 text-sm text-ink-primary focus:border-brand-crimson focus:outline-none focus:ring-2 focus:ring-brand-crimson/20">
    <option value="name-asc">Name (A-Z)</option>
    <option value="name-desc">Name (Z-A)</option>
    <option value="updated">Last Updated</option>
  </select>
</div>
