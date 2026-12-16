<script lang="ts">
  import type { PageProps } from './$types';
  import { page } from '$app/state';
  import { onMount } from 'svelte';
  import { Checkbox, Popover } from 'bits-ui';
  import { flip } from 'svelte/animate';
  import { fade } from 'svelte/transition';
  import { formatArticleDate } from '#lib/articles';
  import SeoHead from '#lib/components/SeoHead.svelte';
  import { filterAndRankArticles } from '#lib/search';
  import { buildBreadcrumbJsonLd } from '#lib/seo';

  const { data }: PageProps = $props();
  let query = $state('');
  let categories = $state<string[]>([]);
  let reducedMotion = $state(true);

  function toggleCategory(slug: string) {
    categories = categories.includes(slug) ? categories.filter((item) => item !== slug) : [...categories, slug];
  }

  onMount(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updatePreference = () => reducedMotion = preference.matches;
    updatePreference();
    preference.addEventListener('change', updatePreference);
    return () => preference.removeEventListener('change', updatePreference);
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
    categories = [];
  });

  const filteredArticles = $derived.by(() => {
    if (query.trim()) {
      const articlesBySlug = new Map(data.articles.map((article) => [article.slug, article]));
      return filterAndRankArticles(data.articles, query, data.articles.length)
        .map((match) => articlesBySlug.get(match.slug)!)
        .filter((article) => categories.length === 0 || categories.includes(article.category));
    }
    return data.articles
      .filter((article) => categories.length === 0 || categories.includes(article.category))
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
  <div class="flex items-start gap-3">
    <label class="relative min-w-0 flex-1">
      <span class="sr-only">Search articles</span>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>
      <input type="search" bind:value={query} placeholder="Search articles..." class="h-11 w-full rounded-lg border border-border-strong bg-surface-card pr-4 pl-10 text-sm text-ink-primary placeholder:text-ink-muted focus:border-brand-crimson focus:outline-none focus:ring-2 focus:ring-brand-crimson/20" />
    </label>
    <Popover.Root>
      <Popover.Trigger class="group flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-border-strong bg-surface-card px-3 text-sm font-medium text-ink-primary hover:border-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson [&::-webkit-details-marker]:hidden">
        <span>Categories{categories.length ? ` (${categories.length})` : ''}</span>
        <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" class="h-4 w-4 motion-safe:transition-transform motion-safe:duration-200 group-data-[state=open]:rotate-180"><path d="m5 7.5 5 5 5-5" /></svg>
      </Popover.Trigger>
      <Popover.Content align="end" sideOffset={8} class="geary-popover z-30 w-80 max-w-[calc(100vw-2rem)] origin-top-right rounded-xl border border-border-subtle bg-surface-card p-2 shadow-lg" aria-label="Filter articles by category">
        <button type="button" onclick={() => categories = []} class="w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-brand-crimson hover:bg-surface-subtle">All categories</button>
        <div class="grid grid-cols-2 gap-x-1">
        {#each data.categories as item (item.slug)}
          <label for={`category-${item.slug}`} class="flex min-h-10 min-w-0 cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-sm text-ink-primary hover:bg-surface-subtle">
            <Checkbox.Root id={`category-${item.slug}`} checked={categories.includes(item.slug)} onCheckedChange={() => toggleCategory(item.slug)} class="category-check motion-safe:transition-colors inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border border-border-strong text-white data-[state=checked]:border-brand-crimson data-[state=checked]:bg-brand-crimson-solid focus-visible:outline-2 focus-visible:outline-brand-crimson">
              {#snippet children({ checked })}
                {#if checked}<svg class="category-check-mark h-3 w-3" aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="m3 8 3 3 7-7" /></svg>{/if}
              {/snippet}
            </Checkbox.Root>
            <span class="min-w-0">{item.title}</span>
          </label>
        {/each}
        </div>
      </Popover.Content>
    </Popover.Root>
  </div>

  {#if filteredArticles.length}
    <div class="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
      {#each filteredArticles as article (article.slug)}
        <a href={`/articles/${article.slug}`} animate:flip={{ duration: reducedMotion ? 0 : 200 }} in:fade={{ duration: reducedMotion ? 0 : 180 }} class="group flex flex-col rounded-xl border border-border-subtle bg-surface-card p-5 transition-colors hover:border-brand-crimson motion-safe:active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-brand-crimson">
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
      <button type="button" onclick={() => { query = ''; categories = []; }} class="mt-3 text-sm font-semibold text-brand-crimson hover:underline focus-visible:outline-2 focus-visible:outline-brand-crimson">Clear search and filters</button>
    </div>
  {/if}
</div>


<style>
  @media (prefers-reduced-motion: no-preference) {
    :global(.category-check-mark) { animation: category-check-in 120ms ease-out; }
  }
  @keyframes category-check-in { from { opacity: 0; transform: scale(.6); } to { opacity: 1; transform: scale(1); } }
</style>
