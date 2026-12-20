<script lang="ts">
  import type { ResourceAction } from '#lib/resource-links';
  import type { GuideSchedule } from '#lib/server/calendar-integrations';
  import { copyText } from '#lib/copy-text';
  import Breadcrumbs from './Breadcrumbs.svelte';
  import MetadataChips from './MetadataChips.svelte';
  import ContributionDialog from './ContributionDialog.svelte';
  import ContributionPrompt from './ContributionPrompt.svelte';
  import ShareControls from './ShareControls.svelte';
  import TableOfContents, { type HeadingItem } from './TableOfContents.svelte';
  import type { CategoryMeta } from '../../data/categories';
  import type { ArticleSource } from '#lib/articles';
  import type { ArticleFreshness } from '#lib/freshness';

  interface Props {
    title: string;
    guideSlug: string;
    turnstileSiteKey: string;
    formattedDate: string;
    freshness?: ArticleFreshness;
    verifiedBy?: string | null;
    articleUrl: string;
    categoryMeta: CategoryMeta;
    headings: HeadingItem[];
    html: string;
    schedules?: GuideSchedule[];
    resourceActions?: ResourceAction[];
    sources: ArticleSource[];
  }

  const {
    title,
    guideSlug,
    turnstileSiteKey,
    formattedDate,
    freshness,
    verifiedBy,
    articleUrl,
    categoryMeta,
    headings,
    html,
    schedules = [],
    resourceActions = [],
    sources,
  }: Props = $props();

  const scheduleSections = $derived.by(() => {
    const inserts = new Map<number, GuideSchedule[]>();
    for (const item of schedules) {
      const start = html.indexOf(`id="${item.heading}"`);
      const end = start < 0 ? -1 : html.indexOf('</h', start);
      const close = end < 0 ? -1 : html.indexOf('>', end);
      if (close < 0) continue;
      const group = inserts.get(close + 1) ?? [];
      group.push(item);
      inserts.set(close + 1, group);
    }
    let cursor = 0;
    const sections = [...inserts].sort(([a], [b]) => a - b).map(([end, items]) => {
      const before = html.slice(cursor, end);
      cursor = end;
      return { before, items };
    });
    return { sections, rest: html.slice(cursor) };
  });

  let contributionOpen = $state(false);
  let contributionTrigger: HTMLElement | undefined = $state();
  function suggestEdit(event: MouseEvent) {
    contributionTrigger = event.currentTarget as HTMLElement;
    contributionOpen = true;
  }

  let proseEl: HTMLElement | undefined = $state();
  const tocHeadings = $derived(headings.filter((h) => h.depth === 2 || h.depth === 3));
  const hasToc = $derived(tocHeadings.length >= 2);

  $effect(() => {
    const _html = html;
    void _html;
    const container = proseEl;
    if (!container) return;

    const cleanups: Array<() => void> = [];

    for (const link of container.querySelectorAll<HTMLAnchorElement>('a[href^="/"]:not([data-umami-event])')) {
      if (link.origin !== window.location.origin) continue;
      const destination = {
        documents: 'document', directories: 'directory', map: 'map', calendar: 'calendar',
      }[link.pathname.split('/')[1] ?? ''];
      if (!destination) continue;
      link.dataset.umamiEvent = 'cross-feature-navigation';
      link.dataset.umamiEventOrigin = 'guide';
      link.dataset.umamiEventDestination = destination;
      cleanups.push(() => {
        delete link.dataset.umamiEvent;
        delete link.dataset.umamiEventOrigin;
        delete link.dataset.umamiEventDestination;
      });
    }

    for (const table of container.querySelectorAll<HTMLTableElement>('table')) {
      table.setAttribute('tabindex', '0');

      const rows = Array.from(table.rows);
      const colCount = rows[0]?.cells.length ?? 0;
      if (colCount >= 2) {
        for (let col = 0; col < colCount; col++) {
          let maxLen = 0;
          for (const row of rows) {
            const text = row.cells[col]?.textContent?.trim() ?? '';
            if (text.length > maxLen) maxLen = text.length;
          }
          const minW = maxLen >= 100 ? '15rem' : maxLen >= 45 ? '11rem' : '';
          if (minW) {
            const headerCell = rows[0]?.cells[col];
            if (headerCell) headerCell.style.minWidth = minW;
          }
        }
      }

      const parent = table.parentElement;
      if (!parent || parent.classList.contains('table-scroll-wrap')) continue;

      const wrap = document.createElement('div');
      wrap.className = 'table-scroll-wrap';
      parent.insertBefore(wrap, table);
      wrap.appendChild(table);

      const updateScrollState = () => {
        const maxScroll = Math.max(0, table.scrollWidth - table.clientWidth);
        const overflows = maxScroll > 2;
        wrap.dataset.canScrollLeft = String(overflows && table.scrollLeft > 2);
        wrap.dataset.canScrollRight = String(overflows && table.scrollLeft < maxScroll - 2);
      };

      table.addEventListener('scroll', updateScrollState, { passive: true });
      cleanups.push(() => table.removeEventListener('scroll', updateScrollState));

      if (typeof ResizeObserver === 'function') {
        const ro = new ResizeObserver(updateScrollState);
        ro.observe(table);
        cleanups.push(() => ro.disconnect());
      } else {
        window.addEventListener('resize', updateScrollState, { passive: true });
        cleanups.push(() => window.removeEventListener('resize', updateScrollState));
      }
      updateScrollState();
    }

    for (const link of container.querySelectorAll<HTMLAnchorElement>(
      'a[href^="http://"], a[href^="https://"]',
    )) {
      try {
        if (new URL(link.href).origin === window.location.origin) continue;
      } catch {
        continue;
      }
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      if (!link.querySelector('.sr-only')) {
        const note = document.createElement('span');
        note.className = 'sr-only';
        note.textContent = ' (opens in new tab)';
        link.appendChild(note);
      }
    }

    for (const heading of container.querySelectorAll('h2[id], h3[id]')) {
      const id = heading.getAttribute('id');
      const headingTitle = heading.textContent?.trim();
      if (!id || !headingTitle || heading.querySelector('.heading-anchor')) continue;

      const anchor = document.createElement('a');
      anchor.className = 'heading-anchor';
      anchor.href = `#${id}`;
      anchor.setAttribute('aria-label', `Link to ${headingTitle}`);
      anchor.textContent = '#';
      const onAnchorClick = () => {
        const url = `${window.location.origin}${window.location.pathname}#${id}`;
        void copyText(url);
      };
      anchor.addEventListener('click', onAnchorClick);
      cleanups.push(() => anchor.removeEventListener('click', onAnchorClick));
      heading.appendChild(anchor);
    }

    return () => {
      for (const cleanup of cleanups) {
        cleanup();
      }
    };
  });
</script>

<div class="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-12">
  <div class="mb-8 border-b border-border-subtle pb-6 max-w-[65ch]">
    <Breadcrumbs
      items={[
        { label: 'Home', href: '/' },
        { label: 'Student Guides', href: '/guides' },
        { label: categoryMeta.title, href: `/guides?category=${categoryMeta.slug}` },
        { label: title },
      ]}
    />

    <h1 class="mt-8 font-heading text-[1.75rem] sm:text-[2.25rem] font-bold leading-[1.2] tracking-[-0.02em] text-ink-primary">
      {title}
    </h1>

    <div class="mt-4 flex flex-wrap items-center justify-between gap-2">
      <div class="flex w-full min-w-0 flex-col items-start gap-2 sm:w-auto sm:flex-row sm:items-center">
        <p class="text-xs font-medium text-ink-secondary">
          Last Updated: {formattedDate}
        </p>
        <MetadataChips {freshness} {verifiedBy} {formattedDate} class="w-full sm:w-auto" />
      </div>

      <ShareControls {title} {articleUrl} kind="student guide" onSuggest={suggestEdit} />
    </div>

    {#if freshness?.status === 'stale'}
      <p role="note" class="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-ink-primary">
        Last updated {formattedDate}. Fees, deadlines, or requirements may have changed—confirm directly with the concerned BulSU office or
        <a href="/contribute" class="font-medium text-brand-crimson hover:underline">suggest an update</a>.
      </p>
    {/if}
  </div>

  <div
    class={hasToc
      ? 'lg:grid lg:grid-cols-[minmax(0,65ch)_260px] lg:gap-12 lg:items-start'
      : 'max-w-[65ch]'}
  >
    <div class="min-w-0">
      <TableOfContents {headings} mode="mobile" />

      <article bind:this={proseEl} class="geary-prose">
        {#each scheduleSections.sections as group}
          {@html group.before}
          <aside aria-label="Upcoming dates on the academic calendar" class="my-5 space-y-3">
            {#each group.items as item (item.action.href)}
              <a href={item.action.href} class="guide-schedule block rounded-xl border border-border-subtle bg-surface-card p-4 transition-colors hover:border-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson sm:p-5"
                data-umami-event="cross-feature-navigation" data-umami-event-origin="guide" data-umami-event-destination="calendar">
                <span class="block text-sm font-semibold">{item.title}</span>
                <span class="mt-1 block text-xs text-ink-secondary">{item.date}</span>
              </a>
            {/each}
          </aside>
        {/each}
        {@html scheduleSections.rest}
      </article>

      {#if resourceActions.length}
        <aside aria-label="Related resources" class="mt-8 space-y-2">
          <p class="text-xs font-semibold uppercase tracking-wider text-ink-secondary">Related resources</p>
          {#each resourceActions as action (action.href)}
            <a href={action.href} class="block rounded-xl border border-border-subtle bg-surface-card p-4 text-sm font-medium hover:border-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson"
              data-umami-event="cross-feature-navigation" data-umami-event-origin="guide" data-umami-event-destination={action.destination}>
              {action.label}
            </a>
          {/each}
        </aside>
      {/if}

      {#if sources.length > 0}
        <aside
          aria-label="Student guide source"
          class="mt-8 rounded-xl border border-border-subtle bg-surface-card p-4 sm:p-5"
        >
          <p class="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
            {sources.length === 1 ? 'Source' : 'Sources'}
          </p>
          <ul class="mt-2 space-y-1.5">
            {#each sources as item (item.label + (item.url ?? ''))}
              <li>
                {#if item.url}
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    class="inline-flex items-baseline gap-1.5 text-sm font-medium text-brand-crimson hover:text-brand-crimson-hover hover:underline underline-offset-2 transition-colors"
                  >
                    <span>{item.label}</span>
                    <span aria-hidden="true">↗</span>
                  </a>
                {:else}
                  <p class="text-sm font-medium text-ink-primary">{item.label}</p>
                {/if}
              </li>
            {/each}
          </ul>
        </aside>
      {/if}
      <ContributionPrompt onSuggest={suggestEdit} />
    </div>

    {#if hasToc}
      <TableOfContents {headings} mode="desktop" />
    {/if}
  </div>
</div>


{#key guideSlug}
<ContributionDialog
  bind:open={contributionOpen}
  context={{ type: 'guide', slug: guideSlug, title }}
  siteKey={turnstileSiteKey}
  returnFocus={contributionTrigger}
/>
{/key}

<style>
  .geary-prose a.guide-schedule { color: var(--color-ink-primary); text-decoration: none; }
</style>
