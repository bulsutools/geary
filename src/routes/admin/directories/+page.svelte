<script lang="ts">
  import { page } from '$app/state';
  import { untrack } from 'svelte';
  import { parseFreshnessFilter } from '#lib/freshness';
  import { FRESHNESS_FILTER_OPTIONS, freshnessSortValue, matchesFreshnessFilter } from '#lib/admin-freshness';
  import ManagementToolbar from '#lib/components/admin/ManagementToolbar.svelte';
  import ManagementTable from '#lib/components/admin/ManagementTable.svelte';
  import FreshnessIndicator from '#lib/components/admin/FreshnessIndicator.svelte';
  import { control, primaryAction, recordLink } from '#lib/components/admin/management-styles';
  import type { PageProps } from './$types';

  const { data }: PageProps = $props();
  let query = $state('');
  let freshnessFilter = $state(untrack(() => parseFreshnessFilter(page.url.searchParams.get('freshness'))));
  const filtersActive = $derived(Boolean(query.trim()) || freshnessFilter !== 'all');
  let sort = $state<'title' | 'updated' | 'freshness'>('title');
  let pageIndex = $state(0);

  const directories = $derived.by(() => {
    const search = query.trim().toLowerCase();
    return data.directories
      .filter((dir) => matchesFreshnessFilter(dir.freshness, freshnessFilter) &&
        [dir.title, dir.slug, dir.description].some((value) => value.toLowerCase().includes(search)))
      .sort((a, b) => {
        if (sort === 'updated') return b.updatedDate.localeCompare(a.updatedDate);
        if (sort === 'freshness') return freshnessSortValue(a.freshness) - freshnessSortValue(b.freshness);
        return a.title.localeCompare(b.title);
      });
  });

  const firstPage = () => (pageIndex = 0);
  function clearSearch() {
    query = '';
    freshnessFilter = 'all';
    firstPage();
  }
</script>

<div class="space-y-4">
  <ManagementToolbar bind:query searchLabel="Search directories" onSearch={firstPage} onReset={filtersActive ? clearSearch : undefined}>
    {#snippet actions()}
      <a href="/admin/directories/new" class={primaryAction}>New directory</a>
    {/snippet}
    {#snippet filters()}
      <select bind:value={freshnessFilter} onchange={firstPage} aria-label="Filter by freshness" class={control}>
        {#each FRESHNESS_FILTER_OPTIONS as option (option.value)}
          <option value={option.value}>{option.label}</option>
        {/each}
      </select>
      <select bind:value={sort} onchange={firstPage} class={control} aria-label="Sort directories">
        <option value="title">Sort: Name (A–Z)</option>
        <option value="updated">Sort: Recently updated</option>
        <option value="freshness">Sort: Least fresh first</option>
      </select>
    {/snippet}
  </ManagementToolbar>

  <ManagementTable
    label="Directory collections"
    rows={directories}
    rowKey={(dir) => dir.slug}
    columns={['Collection', 'Records', 'Freshness', 'Updated']}
    empty="No directory collections yet."
    noResults={filtersActive && data.directories.length > 0}
    bind:pageIndex
  >
    {#snippet cells(dir)}
      <td class="min-w-64">
        <a href={`/admin/directories/${dir.slug}`} class={recordLink}>{dir.title}</a>
        {#if dir.description}<p class="mt-0.5 max-w-prose text-xs text-ink-secondary">{dir.description}</p>{/if}
      </td>
      <td class="tabular-nums text-ink-secondary">{dir.recordCount}</td>
      <td><FreshnessIndicator freshness={dir.freshness} /></td>
      <td class="whitespace-nowrap text-ink-secondary">{dir.updatedDate}</td>
    {/snippet}
  </ManagementTable>

  {#if data.unresolvedLegacy.length > 0}
    <section id="unresolved-relationships" aria-label="Unresolved legacy relationships" class="mt-8 scroll-mt-24 rounded-xl border border-amber-500/40 bg-amber-500/5 p-5">
      <h2 class="font-heading text-base font-semibold text-ink-primary">
        Unresolved legacy relationships ({data.unresolvedLegacy.length})
      </h2>
      <p class="mt-1 text-xs text-ink-secondary">
        These preserved legacy rows reference missing source or target entities and were not automatically migrated.
      </p>
      <ul class="mt-3 divide-y divide-border-subtle text-xs">
        {#each data.unresolvedLegacy as item (item.id)}
          <li class="flex flex-wrap items-center justify-between gap-2 py-2">
            <span class="font-mono text-ink-primary">
              [{item.kind}] {item.ownerDomain}:{item.ownerId} → {item.targetDomain}:{item.targetId}
            </span>
            <span class="text-ink-muted">Missing: {item.missingEndpoint}</span>
          </li>
        {/each}
      </ul>
    </section>
  {/if}
</div>
