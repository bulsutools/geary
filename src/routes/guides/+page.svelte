<script lang="ts">
  import type { PageProps } from './$types';
  import { page } from '$app/state';
  import { onMount, untrack } from 'svelte';
  import ArticleCard from '#lib/components/ArticleCard.svelte';
  import SeoHead from '#lib/components/SeoHead.svelte';
  import { buildBreadcrumbJsonLd } from '#lib/seo';

  const { data }: PageProps = $props();
  const initialCategory = $derived.by<string>(() => {
    const param = page.url.searchParams.get('category');
    return param && data.categories.some((category) => category.slug === param)
      ? param
      : 'all';
  });

  let activeCategory = $state(untrack(() => initialCategory));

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

  const sortedArticles = $derived(
    [...data.articles].sort((a, b) => b.updatedDate.localeCompare(a.updatedDate) || a.title.localeCompare(b.title)),
  );

  const filteredArticles = $derived(
    sortedArticles.filter((article) => activeCategory === 'all' || article.category === activeCategory),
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
  <div class="mx-auto mb-10 max-w-3xl text-center">
    <h1 class="inline-flex items-center justify-center gap-3 font-heading text-3xl sm:text-5xl font-extrabold leading-[1.1] tracking-[-0.03em] text-ink-primary">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-8 w-8 shrink-0 text-brand-crimson sm:h-10 sm:w-10">
        <path d="M12 7v14 M3 18V5a2 2 0 0 1 2-2h2a5 5 0 0 1 5 4 5 5 0 0 1 5-4h2a2 2 0 0 1 2 2v13a1 1 0 0 1-1 1h-3a5 5 0 0 0-5 2 5 5 0 0 0-5-2H4a1 1 0 0 1-1-1Z" />
      </svg>
      <span>Student Guides</span>
    </h1>
    <p class="mt-4 text-pretty text-base sm:text-lg leading-relaxed text-ink-secondary">
      Browse practical guides to enrollment, academics, scholarships, and student life at BulSU.
    </p>
    <div role="group" aria-label="Filter student guides by category" class="mt-6 flex min-w-0 items-center gap-2 max-md:overflow-x-auto max-md:py-1 max-md:[scrollbar-width:none] max-md:[&::-webkit-scrollbar]:hidden md:flex-wrap md:justify-center">
      <button
        type="button"
        aria-pressed={activeCategory === 'all'}
        onclick={() => (activeCategory = 'all')}
        class={`cursor-pointer whitespace-nowrap rounded-full max-md:shrink-0 border px-4 py-1.5 text-sm font-medium motion-safe:transition-colors focus-visible:outline-2 focus-visible:outline-brand-crimson ${
          activeCategory === 'all'
            ? 'border-brand-crimson-solid bg-brand-crimson-solid text-white'
            : 'border-border-subtle bg-surface-card text-ink-primary hover:border-brand-crimson'
        }`}
      >
        All Guides
      </button>
      {#each data.categories as category (category.slug)}
        <button
          type="button"
          aria-pressed={activeCategory === category.slug}
          onclick={() => (activeCategory = category.slug)}
          class={`cursor-pointer whitespace-nowrap rounded-full max-md:shrink-0 border px-4 py-1.5 text-sm font-medium motion-safe:transition-colors focus-visible:outline-2 focus-visible:outline-brand-crimson ${
            activeCategory === category.slug
              ? 'border-brand-crimson-solid bg-brand-crimson-solid text-white'
              : 'border-border-subtle bg-surface-card text-ink-primary hover:border-brand-crimson'
          }`}
        >
          {category.title}
        </button>
      {/each}
    </div>
  </div>

  <div class="grid grid-cols-1 gap-x-6 gap-y-8 md:grid-cols-2 lg:grid-cols-3">
    {#each filteredArticles as article (article.slug)}
      <ArticleCard {article} icon={categoryIconBySlug.get(article.category)} />
    {:else}
      <p role="status" class="col-span-full py-6 text-sm text-ink-secondary">No matching student guides. Try another search.</p>
    {/each}
  </div>
</div>
