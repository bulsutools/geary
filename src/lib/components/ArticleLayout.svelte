<script lang="ts">
  import { copyText } from '#lib/copy-text';
  import Breadcrumbs from './Breadcrumbs.svelte';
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
    sources,
  }: Props = $props();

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
        <div class="flex w-full min-w-0 items-center gap-2 sm:w-auto">
          {#if freshness}
            {#if freshness.status === 'current'}
              <span class="inline-flex min-w-0 items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-800 [.dark_&]:text-emerald-300">
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-3 w-3 shrink-0"><path d="M11 20A7 7 0 0 1 4 13C4 5 14 3 21 3c0 7-2 17-10 17Z" /><path d="M4 21c3-5 7-8 12-11" /></svg>
                {freshness.score}% fresh
              </span>
            {:else if freshness.status === 'aging'}
              <span class="inline-flex min-w-0 items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-800 [.dark_&]:text-amber-300">
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-3 w-3 shrink-0"><path d="M11 20A7 7 0 0 1 4 13C4 5 14 3 21 3c0 7-2 17-10 17Z" /><path d="M4 21c3-5 7-8 12-11" /></svg>
                {freshness.score}% fresh · Details may have changed
              </span>
            {:else}
              <span class="inline-flex min-w-0 items-center gap-1 rounded-full bg-brand-crimson-wash px-2 py-0.5 text-[11px] font-medium text-brand-crimson">
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-3 w-3 shrink-0"><path d="M11 20A7 7 0 0 1 4 13C4 5 14 3 21 3c0 7-2 17-10 17Z" /><path d="M4 21c3-5 7-8 12-11" /></svg>
                {freshness.score}% fresh
              </span>
            {/if}
          {/if}
          {#if verifiedBy}
            <span class="inline-flex min-w-0 max-w-full items-center gap-1 rounded-full bg-brand-crimson-wash px-2 py-0.5 text-[11px] font-medium text-brand-crimson [overflow-wrap:anywhere]"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="h-3 w-3 shrink-0"><path d="m5 12 4 4L19 6" /></svg>Verified by {verifiedBy}</span>
          {/if}
        </div>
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
        {@html html}
      </article>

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
