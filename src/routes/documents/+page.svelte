<script lang="ts">
  import ResourceSearch from '#lib/components/ResourceSearch.svelte';
  import type { PageProps } from './$types';
  import { page } from '$app/state';
  import { Select, Tabs } from 'bits-ui';
  import SeoHead from '#lib/components/SeoHead.svelte';
  import { DOCUMENT_CATEGORY_SLUGS, type DocumentCategorySlug } from '#lib/document-schema';
  import { filterDocuments, getDocumentCategoryMeta } from '#lib/documents';
  import { buildBreadcrumbJsonLd } from '#lib/seo';
  import { CATEGORY_ICON_PATHS } from '../../data/categories';

  const { data }: PageProps = $props();
  let query = $state('');
  let sort = $state('updated');
  $effect(() => { query = page.url.searchParams.get('q') ?? ''; });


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
      query,
      activeCategory === 'all' ? 'all' : (activeCategory as DocumentCategorySlug),
    ).sort((a, b) => sort === 'updated' ? b.updatedDate.localeCompare(a.updatedDate) || a.name.localeCompare(b.name) : (sort === 'name-asc' ? 1 : -1) * a.name.localeCompare(b.name)),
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
  <h1 class="flex items-center gap-3 font-heading text-[1.75rem] sm:text-[2.25rem] font-bold leading-[1.2] tracking-[-0.02em] text-ink-primary">
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-7 w-7 shrink-0 text-brand-crimson sm:h-8 sm:w-8">
      <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z M14 2v4a2 2 0 0 0 2 2h4 M9 13h6 M9 17h6" />
    </svg>
    <span>Documents</span>
  </h1>
  <p class="mt-2.5 mb-6 max-w-2xl text-base leading-relaxed text-ink-secondary">Find the requirements, fees, and steps for requesting BulSU documents.</p>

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
          class="flex cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink-primary data-[state=active]:bg-brand-crimson-wash data-[state=active]:font-semibold data-[state=active]:text-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4 shrink-0">
            <rect x="3" y="3" width="7" height="7" rx="1" />
            <rect x="14" y="3" width="7" height="7" rx="1" />
            <rect x="3" y="14" width="7" height="7" rx="1" />
            <rect x="14" y="14" width="7" height="7" rx="1" />
          </svg>
          <span>View all</span>
        </Tabs.Trigger>
        {#each data.categories as category (category.slug)}
          <Tabs.Trigger
            value={category.slug}
            class="flex cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink-primary data-[state=active]:bg-brand-crimson-wash data-[state=active]:font-semibold data-[state=active]:text-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4 shrink-0">
              <path d={CATEGORY_ICON_PATHS[category.icon]} />
            </svg>
            <span>{category.title}</span>
          </Tabs.Trigger>
        {/each}
      </Tabs.List>
    </aside>

    <div class="min-w-0 flex-1">
      <ResourceSearch bind:query bind:sort resource="Documents" />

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
                class="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-ink-primary data-highlighted:bg-surface-subtle data-selected:bg-surface-subtle data-selected:font-semibold"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4 shrink-0 text-ink-muted">
                  <rect x="3" y="3" width="7" height="7" rx="1" />
                  <rect x="14" y="3" width="7" height="7" rx="1" />
                  <rect x="3" y="14" width="7" height="7" rx="1" />
                  <rect x="14" y="14" width="7" height="7" rx="1" />
                </svg>
                <span>View all</span>
              </Select.Item>
              {#each data.categories as category (category.slug)}
                <Select.Item
                  value={category.slug}
                  label={category.title}
                  class="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-ink-primary data-highlighted:bg-surface-subtle data-selected:bg-surface-subtle data-selected:font-semibold"
                >
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4 shrink-0 text-ink-muted">
                    <path d={CATEGORY_ICON_PATHS[category.icon]} />
                  </svg>
                  <span>{category.title}</span>
                </Select.Item>
              {/each}
            </Select.Content>
          </Select.Portal>
        </Select.Root>
      </div>

      <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
        {#each filteredDocuments as doc (doc.slug)}
          {@const categoryMeta = getDocumentCategoryMeta(doc.category)}
          <a
            href={`/documents/${doc.slug}`}
            class="group flex flex-col justify-between rounded-xl border border-border-subtle bg-surface-card p-5 transition-colors duration-150 hover:border-brand-crimson"
          >
            <div class="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-brand-crimson-wash text-brand-crimson">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-4.5 w-4.5">
                <path d={CATEGORY_ICON_PATHS[categoryMeta.icon]} />
              </svg>
            </div>
            <h2 class="font-heading text-base font-semibold leading-snug text-ink-primary group-hover:text-brand-crimson transition-colors duration-150">
              {doc.name}
            </h2>
            {#if doc.summary?.fee || doc.summary?.processingTime}
              <div class="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
                {#if doc.summary.fee}
                  <span class="inline-flex items-center gap-1.5">
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-3.5 w-3.5 shrink-0">
                      <rect x="2" y="6" width="20" height="12" rx="2" />
                      <circle cx="12" cy="12" r="2.5" />
                    </svg>
                    <span>{doc.summary.fee}</span>
                  </span>
                {/if}
                {#if doc.summary.processingTime}
                  <span class="inline-flex items-center gap-1.5">
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-3.5 w-3.5 shrink-0">
                      <circle cx="12" cy="12" r="9" />
                      <path d="M12 7v5l3 2" />
                    </svg>
                    <span>{doc.summary.processingTime}</span>
                  </span>
                {/if}
              </div>
            {/if}
            <p class="mt-2 line-clamp-2 text-sm leading-relaxed text-ink-secondary">
              {doc.shortDescription}
            </p>
            <p class="mt-auto pt-3 text-xs font-medium text-ink-muted">
              {categoryMeta.title}
            </p>
          </a>
        {:else}
          <p role="status" class="col-span-full py-6 text-sm text-ink-secondary">No matching documents. Try another search.</p>
        {/each}
      </div>
    </div>
  </Tabs.Root>
</div>
