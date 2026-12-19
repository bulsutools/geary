<script lang="ts">
  import Breadcrumbs from '#lib/components/Breadcrumbs.svelte';
  import MetadataChips from '#lib/components/MetadataChips.svelte';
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
    <MetadataChips {freshness} {verifiedBy} {formattedDate} />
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
