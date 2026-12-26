<script lang="ts" generics="Row">
  import AdminSelect from './AdminSelect.svelte';
  import { untrack, type Snippet } from 'svelte';
  import { Button } from 'bits-ui';

  type ColumnDef =
    | string
    | {
        label: string;
        class?: string;
        sortBy?: (row: Row) => string | number;
      };

  let {
    label,
    rows,
    rowKey,
    columns,
    cells,
    empty,
    noResults = false,
    initialSortColumn = null,
    initialSortDir = 'asc',
    pageIndex = $bindable(0),
    pageSize = $bindable(15),
  }: {
    label: string;
    rows: readonly Row[];
    rowKey: (row: Row) => string | number;
    columns: readonly ColumnDef[];
    cells: Snippet<[Row]>;
    empty: string;
    noResults?: boolean;
    initialSortColumn?: number | null;
    initialSortDir?: 'asc' | 'desc';
    pageIndex?: number;
    pageSize?: number;
  } = $props();

  let sortColumn = $state<number | null>(untrack(() => initialSortColumn));
  let sortDir = $state<'asc' | 'desc'>(untrack(() => initialSortDir));

  function toggleSort(index: number) {
    if (sortColumn === index) {
      sortDir = sortDir === 'asc' ? 'desc' : 'asc';
    } else {
      sortColumn = index;
      sortDir = 'asc';
    }
    pageIndex = 0;
  }

  const sortedRows = $derived.by(() => {
    if (sortColumn === null) return rows;
    const col = columns[sortColumn];
    if (!col || typeof col === 'string' || !col.sortBy) return rows;
    const getValue = col.sortBy;
    const dir = sortDir === 'asc' ? 1 : -1;
    return [...rows].sort((a, b) => {
      const av = getValue(a);
      const bv = getValue(b);
      if (typeof av === 'number' && typeof bv === 'number') {
        return (av - bv) * dir;
      }
      return String(av).localeCompare(String(bv), undefined, { numeric: true, sensitivity: 'base' }) * dir;
    });
  });

  const pageCount = $derived(Math.max(1, Math.ceil(sortedRows.length / pageSize)));
  const currentPage = $derived(Math.min(pageIndex, pageCount - 1));
  const start = $derived(currentPage * pageSize);
  const visible = $derived(sortedRows.slice(start, start + pageSize));

  $effect(() => {
    if (pageIndex !== currentPage) pageIndex = currentPage;
  });
</script>

<div class="min-w-0">
  <!-- svelte-ignore a11y_no_noninteractive_tabindex (allow keyboard scrolling when the table overflows) -->
  <div class="relative overflow-x-auto rounded-lg border border-border-subtle bg-surface-card" tabindex="0" role="region" aria-label={label + ' table'}>
    <table class="management-table w-full text-left text-sm">
      <caption class="sr-only">{label}</caption>
      <thead class="border-b border-border-subtle bg-surface-subtle text-xs font-semibold text-ink-secondary">
        <tr>
          {#each columns as column, index}
            {@const colLabel = typeof column === 'string' ? column : column.label}
            {@const colClass = typeof column === 'string' ? '' : column.class}
            {@const sortable = typeof column !== 'string' && Boolean(column.sortBy)}
            <th
              scope="col"
              class={colClass}
              aria-sort={sortable ? (sortColumn === index ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none') : undefined}
            >
              {#if sortable}
                <Button.Root
                  type="button"
                  onclick={() => toggleSort(index)}
                  class="inline-flex cursor-pointer items-center gap-1 rounded-sm font-semibold text-ink-secondary hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-crimson"
                >
                  <span>{colLabel}</span>
                  {#if sortColumn === index}
                    <span aria-hidden="true" class="text-brand-crimson">
                      {sortDir === 'asc' ? '↑' : '↓'}
                    </span>
                  {/if}
                </Button.Root>
              {:else}
                {colLabel}
              {/if}
            </th>
          {/each}
        </tr>
      </thead>
      <tbody class="divide-y divide-border-subtle">
        {#each visible as row (rowKey(row))}
          <tr class="hover:bg-surface-subtle/60 focus-within:bg-surface-subtle/60">
            {@render cells(row)}
          </tr>
        {:else}
          <tr>
            <td colspan={columns.length}>
              <p class="py-6 text-center text-sm text-ink-secondary" role="status">
                {noResults ? 'No records match these filters.' : empty}
              </p>
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>

  <div class="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm text-ink-secondary">
    <p aria-live="polite">
      {#if sortedRows.length}
        {start + 1}–{start + visible.length} of {sortedRows.length}
      {:else}
        0 records
      {/if}
    </p>
    {#if sortedRows.length}
      <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
        <label class="flex items-center gap-2">
          Rows per page
          <AdminSelect label="Rows per page" value={String(pageSize)} options={{ 15: '15', 30: '30', 60: '60' }}
            onChange={(next) => { pageSize = Number(next); pageIndex = 0; }} />
        </label>
        <nav aria-label={label + ' pagination'} class="flex items-center gap-1.5">
          <Button.Root type="button" aria-label="Previous page" disabled={currentPage <= 0} onclick={() => (pageIndex = currentPage - 1)} class="flex size-11 cursor-pointer items-center justify-center rounded-lg hover:bg-surface-subtle disabled:cursor-default disabled:opacity-45">
            <svg viewBox="0 0 20 20" aria-hidden="true" class="size-4" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m12 4-6 6 6 6" /></svg>
          </Button.Root>
          <span class="tabular-nums">Page {currentPage + 1} of {pageCount}</span>
          <Button.Root type="button" aria-label="Next page" disabled={currentPage >= pageCount - 1} onclick={() => (pageIndex = currentPage + 1)} class="flex size-11 cursor-pointer items-center justify-center rounded-lg hover:bg-surface-subtle disabled:cursor-default disabled:opacity-45">
            <svg viewBox="0 0 20 20" aria-hidden="true" class="size-4" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m8 4 6 6-6 6" /></svg>
          </Button.Root>
        </nav>
      </div>
    {/if}
  </div>
</div>

<style>
  .management-table :global(th),
  .management-table :global(td) {
    padding: 0.625rem 1rem;
    vertical-align: middle;
  }

  .management-table :global(thead th) {
    white-space: nowrap;
  }
</style>

