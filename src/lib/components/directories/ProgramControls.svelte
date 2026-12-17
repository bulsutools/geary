<script lang="ts">
  import type { ProgramExamTypeFilter, ProgramSortOrder } from '#lib/directories';

  interface CollegeOption {
    abbr: string;
    name: string;
  }

  interface Props {
    query: string;
    campus: string;
    college: string;
    examType: ProgramExamTypeFilter;
    newOnly: boolean;
    sort: ProgramSortOrder;
    campuses: readonly string[];
    colleges: readonly CollegeOption[];
    totalCount: number;
    filteredCount: number;
    onQueryChange: (value: string) => void;
    onCampusChange: (value: string) => void;
    onCollegeChange: (value: string) => void;
    onExamTypeChange: (value: ProgramExamTypeFilter) => void;
    onNewOnlyChange: (value: boolean) => void;
    onSortChange: (value: ProgramSortOrder) => void;
    onClear: () => void;
  }

  const {
    query,
    campus,
    college,
    examType,
    newOnly,
    sort,
    campuses,
    colleges,
    totalCount,
    filteredCount,
    onQueryChange,
    onCampusChange,
    onCollegeChange,
    onExamTypeChange,
    onNewOnlyChange,
    onSortChange,
    onClear,
  }: Props = $props();

  const hasActiveFilters = $derived(
    query.trim() !== '' ||
      campus !== 'all' ||
      college !== 'all' ||
      examType !== 'all' ||
      newOnly ||
      sort !== 'name-asc',
  );

  const showCollegeFilter = $derived((campus === 'all' || campus === 'Malolos') && colleges.length > 0);
</script>

<section aria-label="Filter and search programs" class="space-y-3">
  <div class="flex flex-wrap items-center gap-2.5">
    <div class="min-w-[220px] flex-1">
      <label for="program-search" class="sr-only">Search programs, majors, or campuses</label>
      <div class="relative">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted">
          <circle cx="11" cy="11" r="7" />
          <path stroke-linecap="round" d="m20 20-3.5-3.5" />
        </svg>
        <input
          id="program-search"
          type="search"
          value={query}
          oninput={(e) => onQueryChange((e.currentTarget as HTMLInputElement).value)}
          placeholder="Search programs..."
          class="h-10 w-full rounded-lg border border-border-strong bg-surface-card pl-9 pr-3 text-sm text-ink-primary placeholder:text-ink-muted focus:border-brand-crimson focus:outline-none"
        />
      </div>
    </div>

    <div>
      <label for="program-campus" class="sr-only">Campus</label>
      <select
        id="program-campus"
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

    {#if showCollegeFilter}
      <div>
        <label for="program-college" class="sr-only">College</label>
        <select
          id="program-college"
          value={college}
          onchange={(e) => onCollegeChange((e.currentTarget as HTMLSelectElement).value)}
          class="h-10 max-w-[220px] cursor-pointer rounded-lg border border-border-strong bg-surface-card px-3 text-sm text-ink-primary focus:border-brand-crimson focus:outline-none"
        >
          <option value="all">All colleges</option>
          {#each colleges as col (col.abbr)}
            <option value={col.abbr}>{col.abbr} - {col.name}</option>
          {/each}
        </select>
      </div>
    {/if}

    <div>
      <label for="program-exam-type" class="sr-only">Exam Type</label>
      <select
        id="program-exam-type"
        value={examType}
        onchange={(e) => onExamTypeChange((e.currentTarget as HTMLSelectElement).value as ProgramExamTypeFilter)}
        class="h-10 cursor-pointer rounded-lg border border-border-strong bg-surface-card px-3 text-sm text-ink-primary focus:border-brand-crimson focus:outline-none"
      >
        <option value="all">All exam types</option>
        <option value="board">With Board Exam</option>
        <option value="non-board">Non-Board</option>
      </select>
    </div>

    <label class="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-border-strong bg-surface-card px-3 text-sm text-ink-primary">
      <input
        type="checkbox"
        checked={newOnly}
        onchange={(e) => onNewOnlyChange((e.currentTarget as HTMLInputElement).checked)}
        class="h-4 w-4 accent-brand-crimson"
      />
      <span>New only</span>
    </label>

    <div class="w-full md:hidden">
      <label for="program-sort" class="sr-only">Sort</label>
      <select
        id="program-sort"
        value={sort}
        onchange={(e) => onSortChange((e.currentTarget as HTMLSelectElement).value as ProgramSortOrder)}
        class="h-10 w-full cursor-pointer rounded-lg border border-border-strong bg-surface-card px-3 text-sm text-ink-primary focus:border-brand-crimson focus:outline-none"
      >
        <option value="name-asc">Sort by Program (A–Z)</option>
        <option value="name-desc">Sort by Program (Z–A)</option>
        <option value="campus-asc">Sort by Campus (A–Z)</option>
        <option value="campus-desc">Sort by Campus (Z–A)</option>
        <option value="exam-type-asc">Sort by Exam Type (Board first)</option>
        <option value="exam-type-desc">Sort by Exam Type (Non-Board first)</option>
        <option value="gwa-desc">Sort by Min. GWA (High–Low)</option>
        <option value="gwa-asc">Sort by Min. GWA (Low–High)</option>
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
    Showing <span class="font-semibold text-ink-primary">{filteredCount}</span> of {totalCount} programs
  </p>
</section>
