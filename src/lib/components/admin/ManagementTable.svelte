<script lang="ts" generics="Row">
  import type { Snippet } from 'svelte';

  let {
    label,
    rows,
    rowKey,
    columns,
    cells,
    empty,
    noResults = false,
    pageIndex = $bindable(0),
    pageSize = $bindable(15),
  }: {
    label: string;
    rows: readonly Row[];
    rowKey: (row: Row) => string | number;
    columns: readonly (string | { label: string; class?: string })[];
    cells: Snippet<[Row]>;
    empty: string;
    noResults?: boolean;
    pageIndex?: number;
    pageSize?: number;
  } = $props();

  const pageCount = $derived(Math.max(1, Math.ceil(rows.length / pageSize)));
  const currentPage = $derived(Math.min(pageIndex, pageCount - 1));
  const start = $derived(currentPage * pageSize);
  const visible = $derived(rows.slice(start, start + pageSize));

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
          {#each columns as column}
            <th scope="col" class={typeof column === 'string' ? '' : column.class}>{typeof column === 'string' ? column : column.label}</th>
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
      {#if rows.length}
        {start + 1}–{start + visible.length} of {rows.length}
      {:else}
        0 records
      {/if}
    </p>
    {#if rows.length}
      <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
        <label class="flex items-center gap-2">
          Rows per page
          <select bind:value={pageSize} onchange={() => (pageIndex = 0)} class="h-11 cursor-pointer rounded-lg border border-border-strong bg-surface-card px-2 text-sm text-ink-primary">
            <option value={15}>15</option>
            <option value={30}>30</option>
            <option value={60}>60</option>
          </select>
        </label>
        <nav aria-label={label + ' pagination'} class="flex items-center gap-1.5">
          <button type="button" aria-label="Previous page" disabled={currentPage <= 0} onclick={() => (pageIndex = currentPage - 1)} class="flex size-11 cursor-pointer items-center justify-center rounded-lg hover:bg-surface-subtle disabled:cursor-default disabled:opacity-45">
            <svg viewBox="0 0 20 20" aria-hidden="true" class="size-4" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m12 4-6 6 6 6" /></svg>
          </button>
          <span class="tabular-nums">Page {currentPage + 1} of {pageCount}</span>
          <button type="button" aria-label="Next page" disabled={currentPage >= pageCount - 1} onclick={() => (pageIndex = currentPage + 1)} class="flex size-11 cursor-pointer items-center justify-center rounded-lg hover:bg-surface-subtle disabled:cursor-default disabled:opacity-45">
            <svg viewBox="0 0 20 20" aria-hidden="true" class="size-4" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m8 4 6 6-6 6" /></svg>
          </button>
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
