<script lang="ts">
  import { DropdownMenu } from 'bits-ui';
  import OverviewPanel from '#lib/components/admin/OverviewPanel.svelte';
  import { primaryAction, recordLink } from '#lib/components/admin/management-styles';
  import { overviewDateLabel } from '#lib/admin-overview';
  import { CALENDAR_CATEGORY_MAP } from '#lib/calendar-types';
  import { contributionStatusLabels } from '#lib/contribution-review';
  import type { PageProps } from './$types';

  const { data }: PageProps = $props();
  const inventory = $derived([
    { label: 'Student guides', value: data.inventory.guides, href: '/admin/articles' },
    { label: 'Documents', value: data.inventory.documents, href: '/admin/documents' },
    { label: 'Directory entries', value: data.inventory.directoryEntries, href: '/admin/directories' },
    { label: 'Mapped locations', value: data.inventory.locations, href: '/admin/map' },
    { label: 'Calendar events', value: data.inventory.events, href: '/admin/calendar' },
  ]);
  const pending = $derived(data.contributions?.filter((row) => row.status !== 'resolved') ?? []);
  const pendingCount = $derived(pending.reduce((sum, item) => sum + item.count, 0));
  const oldestPending = $derived(pending.flatMap((item) => item.oldest ? [item.oldest] : []).sort()[0]);
  const attention = $derived([
    ...(data.health ?? []).filter((row) => row.stale > 0).map((row) => ({
      label: row.label + ' needing an update', count: row.stale, href: row.href + '?freshness=stale',
    })),
    ...(data.integrations?.unresolved ? [{
      label: 'Unresolved legacy relationships', count: data.integrations.unresolved,
      href: '/admin/directories#unresolved-relationships',
    }] : []),
  ]);
  const coverage = $derived(data.health?.reduce((totals, row) => ({
    current: totals.current + row.current,
    aging: totals.aging + row.aging,
    stale: totals.stale + row.stale,
    eligible: totals.eligible + row.eligible,
    scoreSum: totals.scoreSum + row.scoreSum,
    documented: totals.documented + row.documented,
    verified: totals.verified + row.verified,
    total: totals.total + row.total,
  }), { current: 0, aging: 0, stale: 0, eligible: 0, scoreSum: 0, documented: 0, verified: 0, total: 0 }));

  const freshnessStates = [
    { key: 'current', label: 'Current', color: 'bg-emerald-700 [.dark_&]:bg-emerald-400' },
    { key: 'aging', label: 'Check soon', color: 'bg-brand-gold' },
    { key: 'stale', label: 'Needs update', color: 'bg-brand-crimson' },
  ] as const;
  const createActions = [
    { label: 'Student guide', href: '/admin/articles/new' },
    { label: 'Document', href: '/admin/documents/new' },
    { label: 'Directory', href: '/admin/directories/new' },
  ];
  const number = new Intl.NumberFormat('en-PH');
  const timestamp = new Intl.DateTimeFormat('en-PH', {
    timeZone: 'Asia/Manila', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  });

  function displayTimestamp(value: string) {
    const date = new Date(value.includes('T') ? value : value.replace(' ', 'T') + 'Z');
    return Number.isFinite(date.getTime()) ? timestamp.format(date) : value;
  }
</script>

<div class="mx-auto max-w-[90rem] space-y-5">
  <div class="flex flex-wrap items-center justify-between gap-3">
    <time class="text-sm font-medium text-ink-secondary" datetime={data.today}>{overviewDateLabel(data.today, true)}</time>
    <DropdownMenu.Root>
      <DropdownMenu.Trigger class={primaryAction + ' gap-2'}>
        <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" class="size-4"><path d="M10 4v12M4 10h12" /></svg>
        Create
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={6} class="geary-popover z-50 min-w-44 rounded-lg border border-border-subtle bg-surface-card p-1.5 shadow-lg">
          {#each createActions as item (item.href)}
            <DropdownMenu.Item class="rounded-md data-highlighted:bg-surface-subtle">
              {#snippet child({ props })}
                <a {...props} href={item.href} class="flex min-h-11 items-center rounded-md px-3 text-sm text-ink-primary data-highlighted:bg-surface-subtle">{item.label}</a>
              {/snippet}
            </DropdownMenu.Item>
          {/each}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  </div>

  <div class="grid items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] xl:gap-5">
    <div class="min-w-0 space-y-4 xl:space-y-5">
      <OverviewPanel title="Requires attention">
        {#if attention.length}
          <ul class="grid gap-x-5 sm:grid-cols-2">
            {#each attention as item (item.href)}
              <li class="border-t border-border-subtle">
                <a href={item.href} class="flex min-h-11 items-center justify-between gap-3 rounded-sm py-2 text-sm text-ink-primary hover:text-brand-crimson">
                  <span>{item.label}</span>
                  <span class="font-semibold tabular-nums text-brand-crimson">{number.format(item.count)}</span>
                </a>
              </li>
            {/each}
          </ul>
        {/if}
        {#if !attention.length && !pendingCount && data.contributions && data.health && data.integrations}
          <p class="text-sm text-ink-secondary">Nothing needs attention right now.</p>
        {/if}
        {#if data.contributions}
          <div class="mt-3 border-t border-border-subtle pt-3">
            <h3 class="text-xs font-semibold text-ink-secondary">Contributions</h3>
            <ul class="mt-1 flex flex-wrap gap-x-5 gap-y-1">
              {#each data.contributions as item (item.status)}
                <li>
                  <a href={'/admin/contributions?status=' + item.status}
                    class="inline-flex min-h-11 items-center gap-2 rounded-sm text-sm text-ink-secondary hover:text-brand-crimson">
                    {contributionStatusLabels[item.status]}
                    <strong class={item.count && item.status !== 'resolved' ? 'tabular-nums text-brand-crimson' : 'tabular-nums text-ink-primary'}>{number.format(item.count)}</strong>
                  </a>
                </li>
              {/each}
            </ul>
          </div>
        {/if}
        {#if !data.contributions || !data.health || !data.integrations}
          <p class="mt-2 text-sm text-ink-secondary">Some attention counts are unavailable.</p>
        {/if}
        {#if oldestPending}
          <p class="mt-3 text-xs text-ink-secondary">Oldest pending submission <time class="font-semibold text-ink-primary" datetime={oldestPending}>{displayTimestamp(oldestPending)}</time></p>
        {/if}
      </OverviewPanel>

      <OverviewPanel title="Information health" description="Freshness covers guides, documents and directory collections with a valid update date.">
        {#if data.health && coverage}
          <div class="mb-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <strong class="font-heading text-2xl font-bold text-ink-primary">{coverage.eligible ? Math.round(coverage.scoreSum / coverage.eligible) + '%' : '—'}</strong>
            <span class="text-sm text-ink-secondary">
              {coverage.eligible ? `Average freshness across ${number.format(coverage.eligible)} records` : 'No eligible records'}
            </span>
          </div>
          {#if coverage.eligible}
            <ul class="mb-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-ink-secondary" aria-label="Freshness totals">
              {#each freshnessStates as status (status.key)}
                <li class="inline-flex items-center gap-1.5"><span class={'size-2 rounded-full ' + status.color} aria-hidden="true"></span>{status.label} <strong class="text-ink-primary">{coverage[status.key]}</strong></li>
              {/each}
            </ul>
          {/if}
          <ul class="divide-y divide-border-subtle border-y border-border-subtle">
            {#each data.health as item (item.key)}
              <li class="py-3">
                <div class="flex items-center justify-between gap-3 text-sm">
                  <a href={item.href} class={recordLink}>{item.label}</a>
                  <span class="text-xs text-ink-secondary">{item.eligible ? Math.round(item.scoreSum / item.eligible) + '% average' : 'No eligible records'}</span>
                </div>
                {#if item.eligible}
                  <div class="mt-2 flex h-2 overflow-hidden rounded-full bg-surface-subtle" aria-hidden="true">
                    {#each freshnessStates as status (status.key)}
                      <span class={status.color} style:width={item[status.key] / item.eligible * 100 + '%'}></span>
                    {/each}
                  </div>
                  <div class="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-ink-secondary">
                    {#each freshnessStates as status (status.key)}
                      <a class="rounded-sm py-1 hover:text-brand-crimson hover:underline" href={item.href + '?freshness=' + status.key}>{item[status.key]} {status.label.toLowerCase()}</a>
                    {/each}
                  </div>
                {/if}
              </li>
            {/each}
          </ul>
          <div class="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink-secondary">
            <span><strong class="text-ink-primary">{coverage.documented} of {coverage.total}</strong> with documented sources</span>
            <span><strong class="text-ink-primary">{coverage.verified} of {coverage.total}</strong> with recorded verification</span>
          </div>
        {:else}
          <p class="text-sm text-ink-secondary">Information health is unavailable.</p>
        {/if}
      </OverviewPanel>

      <OverviewPanel title={data.isAdmin ? 'Recent activity' : 'Recent content changes'} description="Times shown in Philippine time.">
        {#if data.activity?.length}
          <ul class="divide-y divide-border-subtle">
            {#each data.activity as entry (entry.id)}
              <li class="grid gap-1 py-3 first:pt-0 last:pb-0 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-x-4">
                <div class="min-w-0">
                  {#if entry.href}<a href={entry.href} class={recordLink + ' block break-words text-sm'}>{entry.title}</a>
                  {:else}<span class="break-words text-sm font-semibold text-ink-primary">{entry.title}</span>{/if}
                  <p class="mt-0.5 break-words text-xs text-ink-secondary">{entry.domain} <span aria-hidden="true">·</span> {entry.action} <span aria-hidden="true">·</span> {entry.actor}</p>
                </div>
                <time class="text-xs text-ink-secondary sm:pt-0.5" datetime={entry.date}>{displayTimestamp(entry.date)}</time>
              </li>
            {/each}
          </ul>
        {:else}
          <p class="text-sm text-ink-secondary">{data.activity ? 'No activity has been recorded yet.' : 'Recent activity is unavailable.'}</p>
        {/if}
      </OverviewPanel>
    </div>

    <div class="grid min-w-0 items-start gap-4 md:grid-cols-2 xl:grid-cols-1 xl:gap-5">
      <OverviewPanel title="Information inventory">
        <ul class="divide-y divide-border-subtle">
          {#each inventory as item (item.href)}
            <li>
              <a href={item.href} class="flex min-h-11 items-center justify-between gap-3 rounded-sm text-sm text-ink-secondary hover:text-brand-crimson">
                {item.label}
                <span class="font-heading font-bold tabular-nums text-ink-primary">{item.value === null ? 'Unavailable' : number.format(item.value)}</span>
              </a>
            </li>
          {/each}
        </ul>
        <p class="mt-2 text-xs text-ink-secondary">Directory entries exclude records counted in the other features.</p>
      </OverviewPanel>

      <OverviewPanel title="Upcoming academic events">
        {#snippet action()}
          <a class="rounded-sm text-sm font-medium text-brand-crimson hover:underline" href="/admin/calendar">Open calendar</a>
        {/snippet}
        {#if data.upcoming?.length}
          <ul class="divide-y divide-border-subtle">
            {#each data.upcoming as event (event.id)}
              <li class="py-3 first:pt-0 last:pb-0">
                <a href={'/admin/calendar?' + new URLSearchParams({ event: event.id })} class={recordLink + ' text-sm'}>{event.title}</a>
                <p class="mt-1 text-xs text-ink-secondary">{event.dateLabel}</p>
                {#if CALENDAR_CATEGORY_MAP[event.category]?.label}
                  <p class="mt-0.5 text-xs text-ink-secondary">{CALENDAR_CATEGORY_MAP[event.category].label}</p>
                {/if}
              </li>
            {/each}
          </ul>
        {:else}
          <p class="text-sm text-ink-secondary">{data.upcoming ? 'No upcoming events with confirmed dates.' : 'Upcoming events are unavailable.'}</p>
        {/if}
      </OverviewPanel>

      <OverviewPanel title="Cross-feature relationships">
        {#if data.integrations}
          <dl class="space-y-3 text-sm text-ink-secondary">
            <div class="flex justify-between gap-3"><dt>Established relationships</dt><dd class="font-semibold text-ink-primary">{number.format(data.integrations.relationships ?? 0)}</dd></div>
            <div class="flex justify-between gap-3"><dt>Linked records or collections</dt><dd class="font-semibold text-ink-primary">{number.format(data.integrations.linked ?? 0)}</dd></div>
            <div class="flex justify-between gap-3">
              <dt>{#if data.integrations.unresolved}<a class="text-brand-crimson hover:underline" href="/admin/directories#unresolved-relationships">Unresolved legacy relationships</a>{:else}Unresolved legacy relationships{/if}</dt>
              <dd class="font-semibold text-ink-primary">{number.format(data.integrations.unresolved)}</dd>
            </div>
            <div class="flex justify-between gap-3">
              <dt><a class="text-brand-crimson hover:underline" href="/admin/references">Reference index</a></dt>
              <dd class="font-semibold text-ink-primary">Monitor</dd>
            </div>
          </dl>
        {:else}
          <p class="text-sm text-ink-secondary">Relationship counts are unavailable.</p>
        {/if}
      </OverviewPanel>
    </div>
  </div>
</div>
