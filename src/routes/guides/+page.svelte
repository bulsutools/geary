<script lang="ts">
  import ResourceSearch from '#lib/components/ResourceSearch.svelte';
  import type { PageProps } from './$types';
  import { page } from '$app/state';
  import { onMount } from 'svelte';
  import { Select, Tabs } from 'bits-ui';
  import ArticleCard from '#lib/components/ArticleCard.svelte';
  import SeoHead from '#lib/components/SeoHead.svelte';
  import { buildBreadcrumbJsonLd } from '#lib/seo';
  import { CATEGORY_ICON_PATHS } from '../../data/categories';

  const { data }: PageProps = $props();
  let query = $state('');
  let sort = $state('updated');
  $effect(() => { query = page.url.searchParams.get('q') ?? ''; });
  const searchTerms = $derived(query.trim().toLowerCase().split(/\s+/).filter(Boolean));


  const initialCategory = $derived.by<string>(() => {
    const param = page.url.searchParams.get('category');
    return param && data.categories.some((category) => category.slug === param) ? param : 'all';
  });

  let activeCategory = $state('all');

  $effect(() => {
    activeCategory = initialCategory;
  });

  onMount(() => {
    if (sessionStorage.getItem('geary-barrel-roll') !== '1') return;
    sessionStorage.removeItem('geary-barrel-roll');
    if (page.url.searchParams.get('q')?.trim().toLowerCase() !== 'do a barrel roll' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    requestAnimationFrame(() => {
      document.documentElement.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], { duration: 1500, easing: 'ease-in-out' });
    });
  });

  const activeCategoryLabel = $derived(
    activeCategory === 'all'
      ? 'View all'
      : (data.categories.find((category) => category.slug === activeCategory)?.title ?? 'View all'),
  );

  const sortedArticles = $derived(
    [...data.articles].sort((a, b) => sort === 'updated' ? b.updatedDate.localeCompare(a.updatedDate) || a.title.localeCompare(b.title) : (sort === 'name-asc' ? 1 : -1) * a.title.localeCompare(b.title)),
  );

  const filteredArticles = $derived(
    sortedArticles.filter((article) =>
      (activeCategory === 'all' || article.category === activeCategory) &&
      searchTerms.every((term) => `${article.title} ${article.preview}`.toLowerCase().includes(term)),
    ),
  );

  const categoryIconBySlug = $derived(
    new Map(data.categories.map((category) => [category.slug, category.icon])),
  );

  const canonicalUrl = $derived(new URL('/guides', data.siteOrigin).href);
  const ogImageUrl = $derived(new URL('/og-image.png', data.siteOrigin).href);
  const breadcrumbJsonLd = $derived(buildBreadcrumbJsonLd([
    { name: 'Home', url: new URL('/', data.siteOrigin).href },
    { name: 'Student Guides' },
  ]));
</script>

<SeoHead
  title="Student Guides - Geary"
  description="Browse all BulSU student guides across enrollment, academics, documents, scholarships, policies, organizations, and campus life."
  {canonicalUrl}
  {ogImageUrl}
  jsonLd={breadcrumbJsonLd}
/>

<div class="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-12">
  <h1 class="flex items-center gap-3 font-heading text-[1.75rem] sm:text-[2.25rem] font-bold leading-[1.2] tracking-[-0.02em] text-ink-primary">
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-7 w-7 shrink-0 text-brand-crimson sm:h-8 sm:w-8">
      <path d="M12 7v14 M3 18V5a2 2 0 0 1 2-2h2a5 5 0 0 1 5 4 5 5 0 0 1 5-4h2a2 2 0 0 1 2 2v13a1 1 0 0 1-1 1h-3a5 5 0 0 0-5 2 5 5 0 0 0-5-2H4a1 1 0 0 1-1-1Z" />
    </svg>
    <span>Student Guides</span>
  </h1>
  <p class="mt-2.5 mb-6 text-pretty text-base leading-relaxed text-ink-secondary">Browse practical guides to enrollment, academics, scholarships, and student life at BulSU.</p>

  <Tabs.Root bind:value={activeCategory} class="flex flex-col gap-6 lg:flex-row-reverse lg:items-start lg:gap-8">
    <aside class="hidden lg:sticky lg:top-24 lg:block lg:w-56 lg:shrink-0">
      <p class="mb-2.5 px-3 text-xs font-semibold uppercase tracking-wider text-ink-muted">
        Categories
      </p>
      <Tabs.List
        aria-label="Filter student guides by category"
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
      <ResourceSearch bind:query bind:sort resource="Student Guides" />

      <div class="mb-5 lg:hidden">
        <Select.Root type="single" bind:value={activeCategory}>
          <Select.Trigger
            aria-label="Filter student guides by category"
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
        {#each filteredArticles as article (article.slug)}
          <ArticleCard {article} icon={categoryIconBySlug.get(article.category)} />
        {:else}
          <p role="status" class="col-span-full py-6 text-sm text-ink-secondary">No matching student guides. Try another search.</p>
        {/each}
      </div>
    </div>
  </Tabs.Root>
</div>
