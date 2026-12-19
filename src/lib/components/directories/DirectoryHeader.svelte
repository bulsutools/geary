<script lang="ts">
  import Breadcrumbs from '#lib/components/Breadcrumbs.svelte';
  import ShareControls from '#lib/components/ShareControls.svelte';
  import type { ArticleFreshness } from '#lib/freshness';

  interface Props {
    title: string;
    description: string;
    formattedDate: string;
    pageUrl: string;
    onSuggest?: (event: MouseEvent) => void;
    freshness?: ArticleFreshness;
    verifiedBy?: string;
  }

  const { title, description, formattedDate, freshness, verifiedBy, pageUrl, onSuggest }: Props = $props();
</script>

<header class="border-b border-border-subtle pb-6">
  <Breadcrumbs
    items={[
      { label: 'Home', href: '/' },
      { label: 'Directories', href: '/directories' },
      { label: title },
    ]}
  />

  <h1 class="mt-6 font-heading text-[1.75rem] sm:text-[2.25rem] font-bold leading-[1.2] tracking-[-0.02em] text-ink-primary">
    {title}
  </h1>

  <p class="mt-2.5 text-base leading-relaxed text-ink-secondary">
    {description}
  </p>

  <div class="mt-4 flex flex-wrap items-center justify-between gap-2">
    <div class="flex min-w-0 flex-wrap items-center gap-2">
    <p class="text-xs font-medium text-ink-secondary">
      Last Updated: {formattedDate}
    </p>
    {#if freshness}
      {#if freshness.status === 'current'}
        <span class="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-800 [.dark_&]:text-emerald-300">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-3 w-3 shrink-0">
            <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
            <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
          </svg>
          {freshness.score}% fresh
        </span>
      {:else if freshness.status === 'aging'}
        <span class="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-800 [.dark_&]:text-amber-300">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-3 w-3 shrink-0">
            <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
            <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
          </svg>
          {freshness.score}% fresh · Details may have changed
        </span>
      {:else}
        <span class="inline-flex items-center gap-1 rounded-full bg-brand-crimson-wash px-2 py-0.5 text-[11px] font-medium text-brand-crimson">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-3 w-3 shrink-0">
            <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
            <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
          </svg>
          {freshness.score}% fresh
        </span>
      {/if}
    {/if}
    {#if verifiedBy}
      <span class="inline-flex items-center gap-1 rounded-full bg-brand-crimson-wash px-2 py-0.5 text-[11px] font-medium text-brand-crimson">
        Verified by {verifiedBy}
      </span>
    {/if}
    </div>
    <ShareControls title={title} articleUrl={pageUrl} {onSuggest} kind="directory" />
  </div>

  {#if freshness?.status === 'stale'}
    <p role="note" class="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-ink-primary">
      Last updated {formattedDate}. Individual entries or official links may have changed—confirm with the source below or
      <a href="/contribute" class="font-medium text-brand-crimson hover:underline">suggest an update</a>.
    </p>
  {/if}
</header>
