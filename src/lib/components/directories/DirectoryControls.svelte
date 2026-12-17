<script lang="ts">
  import type { OrgScopeFilter, OrgSortOrder } from '#lib/directories';

  interface CollegeOption {
    abbr: string;
    name: string;
  }

  interface Props {
    query: string;
    scope: OrgScopeFilter;
    category: string;
    college: string;
    sort: OrgSortOrder;
    categories: readonly string[];
    colleges: readonly CollegeOption[];
    totalCount: number;
    filteredCount: number;
    onQueryChange: (value: string) => void;
    onScopeChange: (value: OrgScopeFilter) => void;
    onCategoryChange: (value: string) => void;
    onCollegeChange: (value: string) => void;
    onSortChange: (value: OrgSortOrder) => void;
    onClear: () => void;
  }

  const {
    query,
    scope,
    category,
    college,
    sort,
    categories,
    colleges,
    totalCount,
    filteredCount,
    onQueryChange,
    onScopeChange,
    onCategoryChange,
    onCollegeChange,
    onSortChange,
    onClear,
  }: Props = $props();

  const hasActiveFilters = $derived(
    query.trim() !== '' || scope !== 'all' || category !== 'all' || college !== 'all' || sort !== 'name-asc',
  );

  const showCategoryFilter = $derived(scope !== 'college-based' && categories.length > 0);
  const showCollegeFilter = $derived(scope !== 'university-wide' && colleges.length > 0);
</script>

<section aria-label="Filter and search directory" class="space-y-3">
  <div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-12">
    <div class="lg:col-span-4">
      <label for="directory-search" class="sr-only">Search organizations by name, acronym, or college</label>
      <div class="relative">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted">
          <circle cx="11" cy="11" r="7" />
          <path stroke-linecap="round" d="m20 20-3.5-3.5" />
        </svg>
        <input
          id="directory-search"
          type="search"
          value={query}
          oninput={(e) => onQueryChange((e.currentTarget as HTMLInputElement).value)}
          placeholder="Search organizations..."
          class="h-10 w-full rounded-lg border border-border-strong bg-surface-card pl-9 pr-3 text-sm text-ink-primary placeholder:text-ink-muted focus:border-brand-crimson focus:outline-none"
        />
      </div>
    </div>

    <div class="lg:col-span-2">
      <label for="directory-scope" class="sr-only">Scope</label>
      <select
        id="directory-scope"
        value={scope}
        onchange={(e) => onScopeChange((e.currentTarget as HTMLSelectElement).value as OrgScopeFilter)}
        class="h-10 w-full cursor-pointer rounded-lg border border-border-strong bg-surface-card px-3 text-sm text-ink-primary focus:border-brand-crimson focus:outline-none"
      >
        <option value="all">All scopes</option>
        <option value="university-wide">University-wide</option>
        <option value="college-based">College-based</option>
      </select>
    </div>

    {#if showCategoryFilter}
      <div class="lg:col-span-2">
        <label for="directory-category" class="sr-only">Category</label>
        <select
          id="directory-category"
          value={category}
          onchange={(e) => onCategoryChange((e.currentTarget as HTMLSelectElement).value)}
          class="h-10 w-full cursor-pointer rounded-lg border border-border-strong bg-surface-card px-3 text-sm text-ink-primary focus:border-brand-crimson focus:outline-none"
        >
          <option value="all">All categories</option>
          {#each categories as cat (cat)}
            <option value={cat}>{cat}</option>
          {/each}
        </select>
      </div>
    {/if}

    {#if showCollegeFilter}
      <div class="lg:col-span-2">
        <label for="directory-college" class="sr-only">College</label>
        <select
          id="directory-college"
          value={college}
          onchange={(e) => onCollegeChange((e.currentTarget as HTMLSelectElement).value)}
          class="h-10 w-full cursor-pointer rounded-lg border border-border-strong bg-surface-card px-3 text-sm text-ink-primary focus:border-brand-crimson focus:outline-none"
        >
          <option value="all">All colleges</option>
          {#each colleges as col (col.abbr)}
            <option value={col.abbr}>{col.abbr} - {col.name}</option>
          {/each}
        </select>
      </div>
    {/if}

    <div class="md:hidden">
      <label for="directory-sort" class="sr-only">Sort</label>
      <select
        id="directory-sort"
        value={sort}
        onchange={(e) => onSortChange((e.currentTarget as HTMLSelectElement).value as OrgSortOrder)}
        class="h-10 w-full cursor-pointer rounded-lg border border-border-strong bg-surface-card px-3 text-sm text-ink-primary focus:border-brand-crimson focus:outline-none"
      >
        <option value="name-asc">Sort by Name (A–Z)</option>
        <option value="name-desc">Sort by Name (Z–A)</option>
        <option value="scope">Sort by Scope</option>
        <option value="college">Sort by College / Category</option>
        <option value="links-desc">Sort by Links (Available first)</option>
        <option value="links-asc">Sort by Links (Empty first)</option>
      </select>
    </div>
    {#if hasActiveFilters}
      <div class="flex items-center lg:col-span-2">
        <button
          type="button"
          onclick={onClear}
          class="h-10 cursor-pointer rounded-lg border border-border-subtle bg-canvas-paper px-3 text-xs font-medium text-brand-crimson transition-colors hover:border-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson"
        >
          Clear filters
        </button>
      </div>
    {/if}
  </div>

  <p aria-live="polite" class="text-xs text-ink-muted">
    Showing <span class="font-semibold text-ink-primary">{filteredCount}</span> of {totalCount} organizations
  </p>
</section>
