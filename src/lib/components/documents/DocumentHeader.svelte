<script lang="ts">
  import Breadcrumbs from '#lib/components/Breadcrumbs.svelte';
  import FreshnessNotice from '#lib/components/FreshnessNotice.svelte';
  import ShareControls from '#lib/components/ShareControls.svelte';
  import type { DocumentCategoryMeta } from '#lib/document-schema';
  import type { FreshnessInfo } from '#lib/freshness';

  interface Props {
    name: string;
    shortDescription?: string;
    categoryMeta: DocumentCategoryMeta;
    formattedDate: string;
    formattedVerifiedDate?: string | null;
    freshness?: FreshnessInfo;
    pageUrl: string;
    onSuggest?: (event: MouseEvent) => void;
  }

  const { name, shortDescription, categoryMeta, formattedDate, formattedVerifiedDate = null, freshness, pageUrl, onSuggest }: Props = $props();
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
      {formattedVerifiedDate ? `Last verified: ${formattedVerifiedDate}` : `Last Updated: ${formattedDate}`}
    </p>
    </div>
    <ShareControls title={name} articleUrl={pageUrl} kind="document" {onSuggest} />
  </div>
  {#if freshness?.isStalePublic}
    <FreshnessNotice referenceDate={freshness.referenceDate} verifiedAt={freshness.verifiedAt} kind="document" />
  {/if}
</header>
