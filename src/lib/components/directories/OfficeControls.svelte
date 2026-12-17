<script lang="ts">
  import type { OfficeSortOrder } from '#lib/directories';

  interface Props {
    query: string;
    campus: string;
    sort: OfficeSortOrder;
    campuses: readonly string[];
    totalCount: number;
    filteredCount: number;
    onQueryChange: (value: string) => void;
    onCampusChange: (value: string) => void;
    onSortChange: (value: OfficeSortOrder) => void;
    onClear: () => void;
  }

  const {
    query,
    campus,
    sort,
    campuses,
    totalCount,
    filteredCount,
    onQueryChange,
    onCampusChange,
    onSortChange,
    onClear,
  }: Props = $props();

  const hasActiveFilters = $derived(query.trim() !== '' || campus !== 'all' || sort !== 'name-asc');
</script>

<section aria-label="Filter and search offices" class="space-y-3">
  <div class="flex flex-wrap items-center gap-2.5">
    <div class="min-w-[220px] flex-1">
      <label for="office-search" class="sr-only">Search offices by name, campus, location, or email</label>
      <div class="relative">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted">
          <circle cx="11" cy="11" r="7" />
          <path stroke-linecap="round" d="m20 20-3.5-3.5" />
        </svg>
        <input
          id="office-search"
          type="search"
          value={query}
          oninput={(e) => onQueryChange((e.currentTarget as HTMLInputElement).value)}
          placeholder="Search offices..."
          class="h-10 w-full rounded-lg border border-border-strong bg-surface-card pl-9 pr-3 text-sm text-ink-primary placeholder:text-ink-muted focus:border-brand-crimson focus:outline-none"
        />
      </div>
    </div>

    <div>
      <label for="office-campus" class="sr-only">Campus</label>
      <select
        id="office-campus"
        value={campus}
        onchange={(e) => onCampusChange((e.currentTarget as HTMLSelectElement).value)}
        class="h-10 cursor-pointer rounded-lg border border-border-strong bg-surface-card px-3 text-sm text-ink-primary focus:border-brand-crimson focus:outline-none"
      >
        <option value="all">All campuses</option>
        {#each campuses as item (item)}
          <option value={item}>{item}</option>
        {/each}
      </select>
    </div>

    <div class="w-full md:hidden">
      <label for="office-sort" class="sr-only">Sort</label>
      <select
        id="office-sort"
        value={sort}
        onchange={(e) => onSortChange((e.currentTarget as HTMLSelectElement).value as OfficeSortOrder)}
        class="h-10 w-full cursor-pointer rounded-lg border border-border-strong bg-surface-card px-3 text-sm text-ink-primary focus:border-brand-crimson focus:outline-none"
      >
        <option value="name-asc">Sort by Office (A–Z)</option>
        <option value="name-desc">Sort by Office (Z–A)</option>
        <option value="campus-asc">Sort by Campus (A–Z)</option>
        <option value="campus-desc">Sort by Campus (Z–A)</option>
        <option value="links-desc">Sort by Links (Available first)</option>
        <option value="links-asc">Sort by Links (Empty first)</option>
      </select>
    </div>

    {#if hasActiveFilters}
      <button
        type="button"
        onclick={onClear}
        class="h-10 cursor-pointer rounded-lg border border-border-subtle bg-canvas-paper px-3 text-xs font-medium text-brand-crimson transition-colors hover:border-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson"
      >
        Clear filters
      </button>
    {/if}
  </div>

  <p aria-live="polite" class="text-xs text-ink-muted">
    Showing <span class="font-semibold text-ink-primary">{filteredCount}</span> of {totalCount} offices
  </p>
</section>
