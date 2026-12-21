<script lang="ts">
  import { afterNavigate, beforeNavigate } from '$app/navigation';
  import { page } from '$app/state';
  import { tick } from 'svelte';
  import {
    contributionFilter, contributionInbox, contributionInboxHref, contributionStatuses,
    contributionStatusLabels, contributionStatusStyles, contributionTypeLabels,
  } from '#lib/contribution-review';
  import type { PageProps } from './$types';

  const { data }: PageProps = $props();
  const filters = ['all', ...contributionStatuses] as const;
  const filter = $derived(contributionFilter(page.url.searchParams.get('status')));
  const visible = $derived(filter === 'all' ? data.contributions : data.contributions.filter((item) => item.status === filter));

  beforeNavigate(({ to }) => {
    if (!to?.url.pathname.startsWith(contributionInbox + '/')) return;
    try {
      sessionStorage.setItem(`geary-contributions-scroll:${filter}`, String(window.scrollY));
    } catch {
      // The filter remains in the URL if session storage is unavailable.
    }
  });

  afterNavigate(async ({ from }) => {
    if (!from?.url.pathname.startsWith(contributionInbox + '/')) return;
    try {
      const scroll = sessionStorage.getItem(`geary-contributions-scroll:${filter}`);
      if (scroll === null) return;
      await tick();
      window.scrollTo({ top: Number(scroll), behavior: 'instant' });
    } catch {
      // Navigation works even when session storage is unavailable.
    }
  });
</script>

<div class="min-w-0 space-y-4">
  <header>
    <h1 class="font-heading text-2xl font-bold text-ink-primary">Contributions</h1>
  </header>

  <nav aria-label="Filter contributions by status" class="flex flex-wrap gap-1 border-b border-border-subtle">
    {#each filters as option (option)}
      <a href={contributionInboxHref(option)} aria-current={filter === option ? 'true' : undefined}
        class={`border-b-2 px-3 py-2 text-sm font-medium focus-visible:rounded focus-visible:outline-2 focus-visible:outline-brand-crimson ${
          filter === option ? 'border-brand-crimson text-brand-crimson' : 'border-transparent text-ink-secondary hover:text-ink-primary'
        }`}>
        {option === 'all' ? 'All' : contributionStatusLabels[option]}
      </a>
    {/each}
  </nav>

  {#if data.deleted}<p role="status" class="text-sm text-ink-secondary">Contribution deleted.</p>{/if}
  {#if !visible.length}
    <p class="rounded-xl border border-border-subtle bg-surface-card p-5 text-sm text-ink-secondary">
      {filter === 'all' ? 'No contributions yet.' : 'No contributions with this status.'}
    </p>
  {:else}
    <ul aria-label="Contributions" class="divide-y divide-border-subtle rounded-xl border border-border-subtle bg-surface-card">
      {#each visible as item (item.id)}
        {@const status = contributionFilter(item.status)}
        <li>
          <a href={`${contributionInbox}/${encodeURIComponent(item.id)}${filter === 'all' ? '' : '?status=' + filter}`}
            class="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 px-4 py-3 transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-crimson sm:px-5">
            <span class="min-w-0 font-semibold text-ink-primary">{contributionTypeLabels[item.type] ?? item.type}</span>
            {#if status !== 'all'}
              <span class={`justify-self-end self-start rounded-full px-2 py-0.5 text-xs font-medium ${contributionStatusStyles[status]}`}>{contributionStatusLabels[status]}</span>
            {/if}
            <span class="col-span-2 line-clamp-2 min-w-0 break-words text-sm text-ink-secondary">{item.message}</span>
            <span class="col-span-2 flex flex-wrap gap-x-2 text-xs text-ink-secondary">
              <time datetime={item.createdAt}>{item.createdAt.slice(0, 16).replace('T', ' ')} UTC</time>
              <span aria-hidden="true">·</span>
              <span class="break-words">{item.name || 'Anonymous'}</span>
            </span>
          </a>
        </li>
      {/each}
    </ul>
  {/if}
</div>
