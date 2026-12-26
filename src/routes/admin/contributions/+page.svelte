<script lang="ts">
  import AdminSelect from '#lib/components/admin/AdminSelect.svelte';
  import { afterNavigate, beforeNavigate, goto } from '$app/navigation';
  import { page } from '$app/state';
  import { tick } from 'svelte';
  import {
    contributionFilter, contributionInbox, contributionInboxHref,
    contributionStatusLabels, contributionStatusStyles, contributionTypeLabels,
    parseContributionMessage,
  } from '#lib/contribution-review';
  import ManagementToolbar from '#lib/components/admin/ManagementToolbar.svelte';
  import ManagementTable from '#lib/components/admin/ManagementTable.svelte';
  import type { PageProps } from './$types';

  const { data }: PageProps = $props();
  const filter = $derived(contributionFilter(page.url.searchParams.get('status')));
  let query = $state('');
  let pageSize = $state(15);
  let pageIndex = $state(0);
  const filtersActive = $derived(Boolean(query.trim()) || filter !== 'all');

  const visible = $derived.by(() => {
    const search = query.trim().toLowerCase();
    return data.contributions.filter((item) =>
      (filter === 'all' || item.status === filter) &&
      [item.name || 'Anonymous', item.message, contributionTypeLabels[item.type] ?? item.type]
        .some((value) => value.toLowerCase().includes(search)),
    ).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  });

  const firstPage = () => (pageIndex = 0);
  const statusOrder: Record<string, number> = { new: 0, 'in-review': 1, resolved: 2 };
  const receivedFormatter = new Intl.DateTimeFormat('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Manila',
  });
  function formatReceived(iso: string): string {
    const parsed = new Date(iso.includes('T') ? iso : iso.replace(' ', 'T') + 'Z');
    return Number.isNaN(parsed.getTime()) ? iso.slice(0, 16).replace('T', ' ') : `${receivedFormatter.format(parsed)} PHT`;
  }
  function summarizeMessage(raw: string): string {
    return raw.replace(/\s+/g, ' ').trim();
  }
  function clearFilters() {
    query = '';
    firstPage();
  }

  beforeNavigate(({ to }) => {
    if (!to?.url.pathname.startsWith(contributionInbox + '/')) return;
    try {
      sessionStorage.setItem(`geary-contributions-workspace:${filter}`, JSON.stringify({
        query, pageSize, pageIndex, scroll: window.scrollY,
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
      <AdminSelect label="Filter contributions by status" value={filter} options={{ all: 'All statuses', ...contributionStatusLabels }}
        onChange={(status) => {
          firstPage();
          void goto(contributionInboxHref(status), { reset: false });
        }} />
      {#if filtersActive}
        <a href={contributionInboxHref(null)} onclick={clearFilters} class="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-brand-crimson hover:bg-brand-crimson-wash">Clear filters</a>
      {/if}
    {/snippet}
  </ManagementToolbar>

  <ManagementTable
    label="Contributions"
    rows={visible}
    rowKey={(item) => item.id}
    columns={[
      { label: 'Submission', sortBy: (item) => parseContributionMessage(item.message).title ?? (contributionTypeLabels[item.type] ?? item.type) },
      { label: 'Status', sortBy: (item) => statusOrder[item.status] ?? 99 },
      { label: 'Contributor', sortBy: (item) => item.name || 'Anonymous' },
      { label: 'Received', sortBy: (item) => item.createdAt },
    ]}
    initialSortColumn={3}
    initialSortDir="desc"
    empty="No contributions yet."
    noResults={filtersActive && data.contributions.length > 0}
    bind:pageIndex
    bind:pageSize
  >
    {#snippet cells(item)}
      {@const status = contributionFilter(item.status)}
      {@const resolved = status === 'resolved'}
      {@const parsed = parseContributionMessage(item.message)}
      {@const typeLabel = contributionTypeLabels[item.type] ?? item.type}
      <td class="min-w-64 max-w-lg">
        <a
          href={`${contributionInbox}/${encodeURIComponent(item.id)}${filter === 'all' ? '' : '?status=' + filter}`}
          class={`block min-h-11 rounded-sm py-0.5 focus-visible:outline-2 focus-visible:outline-brand-crimson ${resolved ? 'text-ink-secondary hover:text-ink-primary' : 'text-ink-primary hover:text-brand-crimson'}`}
        >
          <span class={status === 'new' ? 'font-semibold' : 'font-medium'}>
            {parsed.title ?? typeLabel}
          </span>
          {#if parsed.domain || parsed.improvement}
            <span class="mt-0.5 block truncate text-xs font-normal text-ink-muted">
              {[parsed.domain, typeLabel, parsed.improvement].filter(Boolean).join(' · ')}
            </span>
          {/if}
          {#if parsed.body}
            <span class="mt-0.5 block truncate text-[13px] leading-snug font-normal text-ink-secondary">
              {summarizeMessage(parsed.body)}
            </span>
          {/if}
        </a>
      </td>
      <td class="whitespace-nowrap">
        {#if status !== 'all'}
          <span class={`inline-block rounded-md px-2 py-1 text-xs font-medium ${contributionStatusStyles[status]}`}>{contributionStatusLabels[status]}</span>
        {:else}
          <span class="inline-block rounded-md bg-surface-subtle px-2 py-1 text-xs font-medium text-ink-secondary">Unknown</span>
        {/if}
      </td>
      <td class="whitespace-nowrap text-ink-secondary">{item.name || 'Anonymous'}</td>
      <td class="whitespace-nowrap text-xs text-ink-secondary">
        <time datetime={item.createdAt} title={item.createdAt}>{formatReceived(item.createdAt)}</time>
      </td>
    {/snippet}
  </ManagementTable>
</div>


