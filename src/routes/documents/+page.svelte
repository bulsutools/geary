<script lang="ts">
  import type { PageProps } from './$types';
  import { page } from '$app/state';
  import { Select, Tabs } from 'bits-ui';
  import SeoHead from '#lib/components/SeoHead.svelte';
  import { DOCUMENT_CATEGORY_SLUGS, type DocumentCategorySlug } from '#lib/document-schema';
  import { filterDocuments, getDocumentCategoryMeta } from '#lib/documents';
  import { buildBreadcrumbJsonLd } from '#lib/seo';

  const { data }: PageProps = $props();

  const initialCategory = $derived.by<DocumentCategorySlug | 'all'>(() => {
    const param = page.url.searchParams.get('category');
    return param && (DOCUMENT_CATEGORY_SLUGS as readonly string[]).includes(param)
      ? (param as DocumentCategorySlug)
      : 'all';
  });

  let activeCategory = $state<string>('all');

  $effect(() => {
    activeCategory = initialCategory;
  });

  const activeCategoryLabel = $derived(
    activeCategory === 'all'
      ? 'View all'
      : (data.categories.find((category) => category.slug === activeCategory)?.title ?? 'View all'),
  );

  const filteredDocuments = $derived(
    filterDocuments(
      data.documents,
      '',
      activeCategory === 'all' ? 'all' : (activeCategory as DocumentCategorySlug),
    ),
  );

  const canonicalUrl = $derived(new URL('/documents', data.siteOrigin).href);
  const ogImageUrl = $derived(new URL('/og-image.png', data.siteOrigin).href);
  const breadcrumbJsonLd = $derived(
    buildBreadcrumbJsonLd([
      { name: 'Home', url: new URL('/', data.siteOrigin).href },
      { name: 'Documents' },
    ]),
  );
</script>

<SeoHead
  title="Documents - Geary"
  description="Task-oriented guides for requesting BulSU documents: TOR, Certificate of Grades, Good Moral, CAV, Form 137, Transfer Credentials, and Student ID replacement."
  {canonicalUrl}
  {ogImageUrl}
  jsonLd={breadcrumbJsonLd}
/>

<div class="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-12">
  <h1 class="mb-6 font-heading text-[1.75rem] sm:text-[2.25rem] font-bold leading-[1.2] tracking-[-0.02em] text-ink-primary">
    Documents
  </h1>

  <div class="mb-5 lg:hidden">
    <Select.Root type="single" bind:value={activeCategory}>
      <Select.Trigger
        aria-label="Filter documents by category"
        class="group flex h-12 w-full cursor-pointer items-center justify-between gap-3 rounded-lg border border-border-strong bg-surface-card px-3.5 text-sm text-ink-primary hover:border-ink-muted focus-visible:outline-2 focus-visible:outline-brand-crimson"
      >
        <span class="truncate">
          <span class="text-ink-muted">Category</span>
          <span class="ml-1 font-medium text-ink-primary">{activeCategoryLabel}</span>
        </span>
        <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" class="h-4 w-4 shrink-0 text-brand-crimson motion-safe:transition-transform motion-safe:duration-200 group-data-[state=open]:rotate-180">
          <path d="m5 7.5 5 5 5-5" />
        </svg>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content
          sideOffset={6}
          class="geary-popover z-50 max-h-80 min-w-[var(--bits-select-anchor-width)] overflow-y-auto rounded-xl border border-border-subtle bg-surface-card p-1.5 shadow-lg"
        >
          <Select.Item
            value="all"
            label="View all"
            class="flex min-h-10 cursor-pointer items-center rounded-lg px-3 py-2 text-sm text-ink-primary data-highlighted:bg-surface-subtle data-selected:bg-surface-subtle data-selected:font-semibold"
          >
            View all
          </Select.Item>
          {#each data.categories as category (category.slug)}
            <Select.Item
              value={category.slug}
              label={category.title}
              class="flex min-h-10 cursor-pointer items-center rounded-lg px-3 py-2 text-sm text-ink-primary data-highlighted:bg-surface-subtle data-selected:bg-surface-subtle data-selected:font-semibold"
            >
              {category.title}
            </Select.Item>
          {/each}
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  </div>

  <Tabs.Root bind:value={activeCategory} class="flex flex-col gap-6 lg:flex-row-reverse lg:items-start lg:gap-8">
    <aside class="hidden lg:sticky lg:top-24 lg:block lg:w-56 lg:shrink-0">
      <p class="mb-2.5 px-3 text-xs font-semibold uppercase tracking-wider text-ink-muted">
        Categories
      </p>
      <Tabs.List
        aria-label="Filter documents by category"
        class="flex flex-col gap-1"
      >
        <Tabs.Trigger
          value="all"
          class="cursor-pointer rounded-lg px-3 py-2 text-left text-sm font-medium text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink-primary data-[state=active]:bg-brand-crimson-wash data-[state=active]:font-semibold data-[state=active]:text-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson"
        >
          View all
        </Tabs.Trigger>
        {#each data.categories as category (category.slug)}
          <Tabs.Trigger
            value={category.slug}
            class="cursor-pointer rounded-lg px-3 py-2 text-left text-sm font-medium text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink-primary data-[state=active]:bg-brand-crimson-wash data-[state=active]:font-semibold data-[state=active]:text-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson"
          >
            {category.title}
          </Tabs.Trigger>
        {/each}
      </Tabs.List>
    </aside>

    <div class="min-w-0 flex-1 grid grid-cols-1 gap-4 md:grid-cols-2">
      {#each filteredDocuments as doc (doc.slug)}
        {@const categoryMeta = getDocumentCategoryMeta(doc.category)}
        <a
          href={`/documents/${doc.slug}`}
          class="group flex flex-col justify-between rounded-xl border border-border-subtle bg-surface-card p-5 transition-colors duration-150 hover:border-brand-crimson"
        >
          <div class="flex items-start justify-between gap-2">
            <h2 class="font-heading text-base font-semibold leading-snug text-ink-primary group-hover:text-brand-crimson transition-colors duration-150">
              {doc.name}
            </h2>
            <span class="shrink-0 text-xs font-medium text-ink-muted">
              {categoryMeta.title}
            </span>
          </div>
          <p class="mt-1.5 line-clamp-2 text-sm leading-relaxed text-ink-secondary">
            {doc.shortDescription}
          </p>
          {#if doc.summary?.fee || doc.summary?.processingTime}
            <p class="mt-auto pt-3 text-xs text-ink-muted">
              {[doc.summary.fee, doc.summary.processingTime].filter(Boolean).join(' · ')}
            </p>
          {/if}
        </a>
      {/each}
    </div>
  </Tabs.Root>
</div>
