<script lang="ts">
  import type { PageProps } from './$types';
  import { page } from '$app/state';
  import { onMount } from 'svelte';
  import { formatArticleDate } from '#lib/articles';
  import SeoHead from '#lib/components/SeoHead.svelte';
  import { filterAndRankArticles } from '#lib/search';
  import { buildBreadcrumbJsonLd } from '#lib/seo';

  const { data }: PageProps = $props();
  let query = $state('');
  let category = $state('all');
  let categoryScroll: HTMLDivElement | undefined = $state();
  let canScrollLeft = $state(false);
  let canScrollRight = $state(false);

  function updateCategoryScroll() {
    if (!categoryScroll) return;
    canScrollLeft = categoryScroll.scrollLeft > 1;
    canScrollRight = categoryScroll.scrollLeft + categoryScroll.clientWidth < categoryScroll.scrollWidth - 1;
  }

  function scrollCategories(direction: number) {
    categoryScroll?.scrollBy({ left: direction * 200, behavior: 'smooth' });
  }

  $effect(() => {
    const element = categoryScroll;
    if (!element) return;
    const observer = new ResizeObserver(updateCategoryScroll);
    observer.observe(element);
    if (element.firstElementChild) observer.observe(element.firstElementChild);
    updateCategoryScroll();
    return () => observer.disconnect();
  });

  onMount(() => {
    if (sessionStorage.getItem('geary-barrel-roll') !== '1') return;
    sessionStorage.removeItem('geary-barrel-roll');
    if (page.url.searchParams.get('q')?.trim().toLowerCase() !== 'do a barrel roll' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    requestAnimationFrame(() => {
      document.documentElement.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], { duration: 1500, easing: 'ease-in-out' });
    });
  });

  $effect(() => {
    query = page.url.searchParams.get('q') ?? '';
    category = 'all';
  });

  const filteredArticles = $derived.by(() => {
    if (query.trim()) {
      const articlesBySlug = new Map(data.articles.map((article) => [article.slug, article]));
      return filterAndRankArticles(data.articles, query, data.articles.length)
        .map((match) => articlesBySlug.get(match.slug)!)
        .filter((article) => category === 'all' || article.category === category);
    }
    return data.articles
      .filter((article) => category === 'all' || article.category === category)
      .sort((a, b) => b.updatedDate.localeCompare(a.updatedDate) || a.title.localeCompare(b.title));
  });

  const canonicalUrl = $derived(new URL('/articles', data.siteOrigin).href);
  const ogImageUrl = $derived(new URL('/og-image.png', data.siteOrigin).href);
  const breadcrumbJsonLd = $derived(buildBreadcrumbJsonLd([
    { name: 'Home', url: new URL('/', data.siteOrigin).href },
    { name: 'Articles' },
  ]));
</script>

<SeoHead
  title="Articles - Geary"
  description="Browse all BulSU student articles across enrollment, academics, documents, scholarships, policies, organizations, and campus life."
  {canonicalUrl}
  {ogImageUrl}
  jsonLd={breadcrumbJsonLd}
/>

<div class="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-12">
  <h1 class="sr-only">Articles</h1>
  <div class="flex flex-col gap-3 sm:flex-row">
    <label class="relative min-w-0 flex-1">
      <span class="sr-only">Search articles</span>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>
      <input type="search" bind:value={query} placeholder="Search articles..." class="h-11 w-full rounded-lg border border-border-strong bg-surface-card pr-4 pl-10 text-sm text-ink-primary placeholder:text-ink-muted focus:border-brand-crimson focus:outline-none focus:ring-2 focus:ring-brand-crimson/20" />
    </label>
  </div>

  <div class="mt-5 flex items-stretch border-b border-border-subtle" role="group" aria-label="Filter articles by category">
    {#if canScrollLeft}
      <button type="button" aria-label="Scroll categories left" onclick={() => scrollCategories(-1)} class="shrink-0 px-2 text-ink-secondary hover:text-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson">‹</button>
    {/if}
    <div bind:this={categoryScroll} onscroll={updateCategoryScroll} class="category-scroll min-w-0 flex-1 overflow-x-auto">
    <div class="flex w-max min-w-full items-stretch gap-6 sm:gap-8">
      <button type="button" aria-pressed={category === 'all'} onclick={() => category = 'all'} class={`shrink-0 border-b-2 px-0.5 py-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand-crimson ${category === 'all' ? 'border-brand-crimson text-brand-crimson' : 'border-transparent text-ink-secondary hover:text-ink-primary'}`}>All</button>
      {#each data.categories as item (item.slug)}
        <button type="button" aria-pressed={category === item.slug} onclick={() => category = item.slug} class={`shrink-0 border-b-2 px-0.5 py-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand-crimson ${category === item.slug ? 'border-brand-crimson text-brand-crimson' : 'border-transparent text-ink-secondary hover:text-ink-primary'}`}>{item.title}</button>
      {/each}
    </div>
    </div>
    {#if canScrollRight}
      <button type="button" aria-label="Scroll categories right" onclick={() => scrollCategories(1)} class="shrink-0 px-2 text-ink-secondary hover:text-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson">›</button>
    {/if}
  </div>

  {#if filteredArticles.length}
    <div class="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
      {#each filteredArticles as article (article.slug)}
        <a href={`/articles/${article.slug}`} class="group flex flex-col rounded-xl border border-border-subtle bg-surface-card p-5 transition-colors hover:border-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson">
          <span class="mb-2 text-xs font-semibold text-brand-crimson">{article.categoryLabel}</span>
          <h2 class="font-heading text-base font-semibold leading-snug text-ink-primary group-hover:text-brand-crimson">{article.title}</h2>
          <p class="mt-2 line-clamp-2 text-sm leading-relaxed text-ink-secondary">{article.preview}</p>
          <p class="mt-auto pt-4 text-xs text-ink-muted">Last updated <time datetime={article.updatedDate}>{formatArticleDate(new Date(article.updatedDate))}</time></p>
        </a>
      {/each}
    </div>
  {:else}
    <div class="mt-6 rounded-xl border border-border-subtle bg-surface-card px-5 py-12 text-center">
      <p class="text-sm text-ink-secondary">No articles match your search.</p>
      <button type="button" onclick={() => { query = ''; category = 'all'; }} class="mt-3 text-sm font-semibold text-brand-crimson hover:underline focus-visible:outline-2 focus-visible:outline-brand-crimson">Clear search and filters</button>
    </div>
  {/if}
</div>

<style>
  .category-scroll { scrollbar-width: none; }
  .category-scroll::-webkit-scrollbar { display: none; }
</style>
