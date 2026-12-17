<script lang="ts">
  import type { PageProps } from './$types';
  import SeoHead from '#lib/components/SeoHead.svelte';
  import { buildBreadcrumbJsonLd } from '#lib/seo';
  import { CATEGORY_ICON_PATHS } from '../../data/categories';

  const { data }: PageProps = $props();

  const canonicalUrl = $derived(new URL('/directories', data.siteOrigin).href);
  const ogImageUrl = $derived(new URL('/og-image.png', data.siteOrigin).href);
  const breadcrumbJsonLd = $derived(buildBreadcrumbJsonLd([
    { name: 'Home', url: new URL('/', data.siteOrigin).href },
    { name: 'Directories' },
  ]));
</script>

<SeoHead
  title="Directories - Geary"
  description="Find recognized BulSU student organizations, official pages, and campus directories."
  {canonicalUrl}
  {ogImageUrl}
  jsonLd={breadcrumbJsonLd}
/>

<div class="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-12">
  <h1 class="font-heading text-[1.75rem] sm:text-[2.25rem] font-bold leading-[1.2] tracking-[-0.02em] text-ink-primary">
    Directories
  </h1>
  <p class="mt-2 max-w-2xl text-sm leading-relaxed text-ink-secondary sm:text-base">
    Find recognized university organizations and official campus listings.
  </p>

  <div class="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
    {#each data.collections as collection (collection.slug)}
      <a
        href={`/directories/${collection.slug}`}
        class="group flex flex-col justify-between rounded-xl border border-border-subtle bg-surface-card p-5 transition-colors duration-150 hover:border-brand-crimson"
      >
        <div>
          <div class="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-brand-crimson-wash text-brand-crimson">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-5 w-5">
              <path d={CATEGORY_ICON_PATHS[collection.icon]} />
            </svg>
          </div>
          <h2 class="font-heading text-lg font-bold text-ink-primary transition-colors duration-150 group-hover:text-brand-crimson">
            {collection.title}
          </h2>
          <p class="mt-1.5 text-sm leading-relaxed text-ink-secondary">
            {collection.description}
          </p>
        </div>

        <div class="mt-auto flex items-center justify-between gap-2 pt-4 text-xs text-ink-muted">
          <span>{collection.recordCount} entries</span>
          <span aria-hidden="true" class="inline-flex shrink-0 items-center text-brand-crimson transition-transform duration-150 group-hover:translate-x-0.5">
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" class="h-3.5 w-3.5">
              <path stroke-linecap="round" stroke-linejoin="round" d="M3.5 8h9M9 4.5 12.5 8 9 11.5" />
            </svg>
          </span>
        </div>
      </a>
    {/each}
  </div>
</div>
