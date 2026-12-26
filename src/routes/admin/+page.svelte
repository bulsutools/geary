<script lang="ts">
  import OverviewPanel from '#lib/components/admin/OverviewPanel.svelte';
  import { recordLink } from '#lib/components/admin/management-styles';
  import { CALENDAR_CATEGORY_MAP } from '#lib/calendar-types';
  import { contributionInboxHref, contributionStatusLabels, contributionStatuses } from '#lib/contribution-review';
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
  const oldestPending = $derived(pending.flatMap((item) => item.oldest ? [item.oldest] : []).sort()[0]);
  const statusItems = $derived([
    ...contributionStatuses
      .filter((status) => status !== 'resolved')
      .map((status) => ({
        label: status === 'new' ? 'New contributions' : contributionStatusLabels[status],
        count: data.contributions?.find((row) => row.status === status)?.count,
        href: contributionInboxHref(status),
        attention: true,
        hint: undefined,
        oldest: status === 'new' ? oldestPending : undefined,
      })),
    {
      label: 'Needs review',
      count: data.needsReviewCount,
      href: '/admin/articles',
      attention: true,
      hint: data.needsReviewCount === 0 ? 'All up to date' : 'Guides & documents',
      oldest: undefined,
    },
    {
      label: 'Unresolved relationships',
      count: data.integrations?.unresolved,
      href: '/admin/directories#unresolved-relationships',
      attention: true,
      hint: data.integrations?.unresolved === 0 ? 'All links valid' : undefined,
      oldest: undefined,
    },
  ]);
  const number = new Intl.NumberFormat('en-PH');
  const timestamp = new Intl.DateTimeFormat('en-PH', {
    timeZone: 'Asia/Manila', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  });

  function displayTimestamp(value: string) {
    const date = new Date(value.includes('T') ? value : value.replace(' ', 'T') + 'Z');
    return Number.isFinite(date.getTime()) ? `${timestamp.format(date)} PHT` : value;
  }
</script>

<div class="mx-auto grid max-w-[90rem] gap-4 xl:gap-5">
  <section aria-label="Requires attention" class="overflow-hidden rounded-xl border border-border-subtle bg-surface-card">
    <h2 class="sr-only">Requires attention</h2>
    <ul class="grid grid-cols-2 md:grid-cols-4">
      {#each statusItems as item (item.href)}
        <li class="min-w-0 border-border-subtle max-md:even:border-l max-md:nth-[n+3]:border-t md:not-first:border-l">
          <a href={item.href} class="group flex h-full flex-col gap-1 p-4 transition-colors hover:bg-surface-subtle/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-crimson sm:p-5">
            <span class="text-sm font-medium text-ink-secondary transition-colors group-hover:text-brand-crimson">{item.label}</span>
            <strong class="font-heading text-2xl leading-tight tabular-nums"
              class:text-brand-crimson={item.attention && !!item.count}
              class:text-ink-primary={!item.attention || !item.count}>
              {#if item.count == null}
                <span class="text-sm font-medium text-ink-muted">Unavailable</span>
              {:else}
                {number.format(item.count)}
              {/if}
            </strong>
            {#if item.oldest}
              <span class="text-xs text-ink-secondary">Oldest pending <time datetime={item.oldest}>{displayTimestamp(item.oldest)}</time></span>
            {:else if 'hint' in item && item.hint}
              <span class="text-xs text-ink-muted">{item.hint}</span>
            {/if}
          </a>
        </li>
      {/each}
    </ul>
  </section>

  <div class="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(19rem,1fr)] xl:gap-5">
    <OverviewPanel title={data.isAdmin ? 'Recent activity' : 'Recent content changes'}>
      {#if data.activity?.length}
        <ul class="divide-y divide-border-subtle">
          {#each data.activity as entry (entry.id)}
            <li class="grid gap-1 py-3 first:pt-0 last:pb-0 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-x-4">
              <div class="min-w-0">
                {#if entry.href}<a href={entry.href} class={recordLink + ' block break-words text-sm'}>{entry.title}</a>
                {:else}<span class="break-words text-sm font-semibold text-ink-primary">{entry.title}</span>{/if}
                <p class="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-ink-secondary">
                  <span class="rounded bg-surface-subtle px-1.5 py-0.5 font-medium text-ink-secondary">{entry.domain}</span>
                  <span>{entry.action}</span>
                  <span aria-hidden="true">·</span>
                  <span>{entry.actor}</span>
                </p>
              </div>
              <time class="text-xs tabular-nums text-ink-secondary sm:pt-0.5 sm:text-right" datetime={entry.date}>{displayTimestamp(entry.date)}</time>
            </li>
          {/each}
        </ul>
      {:else}
        <p class="text-sm text-ink-secondary">{data.activity ? 'No activity has been recorded yet.' : 'Recent activity is unavailable.'}</p>
      {/if}
    </OverviewPanel>

    <div class="grid min-w-0 gap-4 xl:gap-5">
      <OverviewPanel title="Upcoming academic events">
        {#snippet action()}
          <a class="rounded-sm text-sm font-medium text-brand-crimson hover:underline" href="/admin/calendar">Open calendar</a>
        {/snippet}
        {#if data.upcoming?.length}
          <ul class="divide-y divide-border-subtle">
            {#each data.upcoming as event (event.id)}
              <li class="py-3 first:pt-0 last:pb-0">
                <a href={'/admin/calendar?' + new URLSearchParams({ event: event.id })} class={recordLink + ' block break-words text-sm'}>{event.title}</a>
                <p class="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-ink-secondary">
                  <span>{event.dateLabel}</span>
                  {#if CALENDAR_CATEGORY_MAP[event.category]?.label}
                    <span aria-hidden="true">·</span>
                    <span>{CALENDAR_CATEGORY_MAP[event.category].label}</span>
                  {/if}
                </p>
              </li>
            {/each}
          </ul>
        {:else}
          <p class="text-sm text-ink-secondary">{data.upcoming ? 'No upcoming events with confirmed dates.' : 'Upcoming events are unavailable.'}</p>
        {/if}
      </OverviewPanel>

      <OverviewPanel title="Information inventory">
        <ul class="divide-y divide-border-subtle">
          {#each inventory as item (item.href)}
            <li>
              <a href={item.href} class="-mx-2 flex min-h-11 items-center justify-between gap-3 rounded-lg px-2 text-sm text-ink-secondary transition-colors hover:bg-surface-subtle/60 hover:text-brand-crimson">
                {item.label}
                {#if item.value === null}
                  <span class="text-xs font-medium text-ink-muted">Unavailable</span>
                {:else}
                  <span class="text-right font-heading font-bold tabular-nums text-ink-primary">{number.format(item.value)}</span>
                {/if}
              </a>
            </li>
          {/each}
        </ul>
      </OverviewPanel>
    </div>
  </div>
</div>
