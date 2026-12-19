<script lang="ts">
  import Breadcrumbs from '#lib/components/Breadcrumbs.svelte';
  import MetadataChips from '#lib/components/MetadataChips.svelte';
  import ShareControls from '#lib/components/ShareControls.svelte';
  import type { ArticleFreshness } from '#lib/freshness';
  import type { DocumentCategoryMeta } from '#lib/document-schema';

  interface Props {
    name: string;
    shortDescription?: string;
    categoryMeta: DocumentCategoryMeta;
    formattedDate: string;
    pageUrl: string;
    onSuggest?: (event: MouseEvent) => void;
    freshness?: ArticleFreshness;
    verifiedBy?: string;
  }

  const { name, shortDescription, categoryMeta, formattedDate, freshness, verifiedBy, pageUrl, onSuggest }: Props = $props();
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

  {#if shortDescription}
    <p class="mt-2.5 text-base leading-relaxed text-ink-secondary">
      {shortDescription}
    </p>
  {/if}

  <div class="mt-4 flex flex-wrap items-center justify-between gap-2">
    <div class="flex min-w-0 flex-wrap items-center gap-2">
    <p class="text-xs font-medium text-ink-secondary">
      Last Updated: {formattedDate}
    </p>
    <MetadataChips {freshness} {verifiedBy} {formattedDate} />
    </div>
    <ShareControls title={name} articleUrl={pageUrl} {onSuggest} kind="document" />
  </div>

  {#if freshness?.status === 'stale'}
    <p role="note" class="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-ink-primary">
      Last updated {formattedDate}. Fees, processing times, or requirements may have changed—confirm directly with the issuing office or
      <a href="/contribute" class="font-medium text-brand-crimson hover:underline">suggest an update</a>.
    </p>
  {/if}
</header>
