<script lang="ts">
  import { afterNavigate, beforeNavigate } from '$app/navigation';
  import { page } from '$app/state';
  import { tick } from 'svelte';
  import {
    contributionFilter, contributionInbox, contributionInboxHref, contributionStatuses,
    contributionStatusLabels, contributionStatusStyles, contributionTypeLabels,
  } from '#lib/contribution-review';
  import ManagementToolbar from '#lib/components/admin/ManagementToolbar.svelte';
  import ManagementTable from '#lib/components/admin/ManagementTable.svelte';
  import { control, recordLink } from '#lib/components/admin/management-styles';
  import type { PageProps } from './$types';

  const { data }: PageProps = $props();
  const statuses = ['all', ...contributionStatuses] as const;
  const filter = $derived(contributionFilter(page.url.searchParams.get('status')));
  let query = $state('');
  let oldestFirst = $state(false);
  let pageSize = $state(15);
  let pageIndex = $state(0);
  const filtersActive = $derived(Boolean(query.trim()) || filter !== 'all');

  const visible = $derived.by(() => {
    const search = query.trim().toLowerCase();
    return data.contributions.filter((item) =>
      (filter === 'all' || item.status === filter) &&
      [item.name || 'Anonymous', item.message, contributionTypeLabels[item.type] ?? item.type]
        .some((value) => value.toLowerCase().includes(search)),
    ).sort((a, b) => oldestFirst ? a.createdAt.localeCompare(b.createdAt) : b.createdAt.localeCompare(a.createdAt));
  });

  const firstPage = () => (pageIndex = 0);
  function clearFilters() {
    query = '';
    firstPage();
  }

  beforeNavigate(({ to }) => {
    if (!to?.url.pathname.startsWith(contributionInbox + '/')) return;
    try {
      sessionStorage.setItem(`geary-contributions-workspace:${filter}`, JSON.stringify({
        query, oldestFirst, pageSize, pageIndex, scroll: window.scrollY,
      }));
    } catch {
      // Filtering by status remains available through the URL.
    }
  });

  afterNavigate(async ({ from }) => {
    if (!from?.url.pathname.startsWith(contributionInbox + '/')) return;
    try {
      const stored = sessionStorage.getItem(`geary-contributions-workspace:${filter}`);
      if (!stored) return;
      const snapshot = JSON.parse(stored);
      query = typeof snapshot.query === 'string' ? snapshot.query : '';
      oldestFirst = snapshot.oldestFirst === true;
      pageSize = [15, 30, 60].includes(snapshot.pageSize) ? snapshot.pageSize : 15;
      pageIndex = Number.isInteger(snapshot.pageIndex) ? Math.max(0, snapshot.pageIndex) : 0;
      await tick();
      window.scrollTo({ top: Number(snapshot.scroll) || 0, behavior: 'instant' });
    } catch {
      // Navigation works even when session storage is unavailable.
    }
  });
</script>

<div class="space-y-4">
  {#if data.deleted}<p role="status" class="text-sm text-ink-secondary">Contribution deleted.</p>{/if}

  <ManagementToolbar bind:query searchLabel="Search contributions" onSearch={firstPage}>
    {#snippet filters()}
      <nav aria-label="Filter contributions by status" class="flex flex-wrap gap-1">
        {#each statuses as option (option)}
          <a href={contributionInboxHref(option)} onclick={firstPage} aria-current={filter === option ? 'true' : undefined}
            class={`inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium ${filter === option
              ? 'bg-brand-crimson-wash text-brand-crimson'
              : 'text-ink-secondary hover:bg-surface-subtle'}`}>
            {option === 'all' ? 'All' : contributionStatusLabels[option]}
          </a>
        {/each}
      </nav>
      <select bind:value={oldestFirst} onchange={firstPage} aria-label="Sort contributions" class={control}>
        <option value={false}>Sort: Newest first</option>
        <option value={true}>Sort: Oldest first</option>
      </select>
      {#if filtersActive}
        <a href={contributionInboxHref(null)} onclick={clearFilters} class="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-brand-crimson hover:bg-brand-crimson-wash">Clear filters</a>
      {/if}
    {/snippet}
  </ManagementToolbar>

  <ManagementTable
    label="Contributions"
    rows={visible}
    rowKey={(item) => item.id}
    columns={['Submission', 'Status', 'Contributor', 'Received']}
    empty="No contributions yet."
    noResults={filtersActive && data.contributions.length > 0}
    bind:pageIndex
    bind:pageSize
  >
    {#snippet cells(item)}
      {@const status = contributionFilter(item.status)}
      <td class="w-1/2 min-w-64">
        <a href={`${contributionInbox}/${encodeURIComponent(item.id)}${filter === 'all' ? '' : '?status=' + filter}`} class={`block ${recordLink}`}>
          {contributionTypeLabels[item.type] ?? item.type}
          <span class="mt-0.5 line-clamp-2 break-words text-sm font-normal text-ink-secondary">{item.message}</span>
        </a>
      </td>
      <td class="whitespace-nowrap">
        {#if status !== 'all'}
          <span class={`rounded-md px-2 py-1 text-xs font-medium ${contributionStatusStyles[status]}`}>{contributionStatusLabels[status]}</span>
        {:else}
          <span class="text-xs text-ink-secondary">Unknown</span>
        {/if}
      </td>
      <td class="min-w-32 break-words text-ink-secondary">{item.name || 'Anonymous'}</td>
      <td class="whitespace-nowrap text-xs text-ink-secondary">
        <time datetime={item.createdAt}>{item.createdAt.slice(0, 16).replace('T', ' ')} UTC</time>
      </td>
    {/snippet}
  </ManagementTable>
</div>
