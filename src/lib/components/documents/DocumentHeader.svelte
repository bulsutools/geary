<script lang="ts">
  import Breadcrumbs from '#lib/components/Breadcrumbs.svelte';
  import type { ArticleFreshness } from '#lib/freshness';
  import type { DocumentCategoryMeta } from '#lib/document-schema';

  interface Props {
    name: string;
    categoryMeta: DocumentCategoryMeta;
    formattedDate: string;
    freshness?: ArticleFreshness;
    verifiedBy?: string;
  }

  const { name, categoryMeta, formattedDate, freshness, verifiedBy }: Props = $props();
</script>

<header class="border-b border-border-subtle pb-6">
  <Breadcrumbs
    items={[
      { label: 'Home', href: '/' },
      { label: 'Documents', href: '/documents' },
      { label: categoryMeta.title, href: `/documents?category=${categoryMeta.slug}` },
      { label: name },
    ]}
  />

  <h1 class="mt-6 font-heading text-[1.75rem] sm:text-[2.25rem] font-bold leading-[1.2] tracking-[-0.02em] text-ink-primary">
    {name}
  </h1>

  <div class="mt-4 flex flex-wrap items-center gap-2">
    <p class="text-xs font-medium text-ink-secondary">
      Last Updated: {formattedDate}
    </p>
    {#if freshness}
      {#if freshness.status === 'current'}
        <span class="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-800 [.dark_&]:text-emerald-300">
          {freshness.score}% fresh
        </span>
      {:else if freshness.status === 'aging'}
        <span class="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-800 [.dark_&]:text-amber-300">
          {freshness.score}% fresh · Details may have changed
        </span>
      {:else}
        <span class="inline-flex items-center gap-1 rounded-full bg-brand-crimson-wash px-2 py-0.5 text-[11px] font-medium text-brand-crimson">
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

  {#if freshness?.status === 'stale'}
    <p role="note" class="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-ink-primary">
      Last updated {formattedDate}. Fees, processing times, or requirements may have changed—confirm directly with the issuing office or
      <a href="/contribute" class="font-medium text-brand-crimson hover:underline">suggest an update</a>.
    </p>
  {/if}
</header>
