<script lang="ts">
  import type { PageProps } from './$types';
  import SeoHead from '#lib/components/SeoHead.svelte';
  import { buildBreadcrumbJsonLd } from '#lib/seo';
  import { CATEGORY_ICON_PATHS } from '../../data/categories';

  const { data }: PageProps = $props();
  const filteredCollections = $derived(
    [...data.collections].sort((a, b) => a.title.localeCompare(b.title)),
  );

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
  <div class="mx-auto mb-10 max-w-3xl text-center">
    <h1 class="inline-flex items-center justify-center gap-3 font-heading text-3xl sm:text-5xl font-extrabold leading-[1.1] tracking-[-0.03em] text-ink-primary">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-8 w-8 shrink-0 text-brand-crimson sm:h-10 sm:w-10">
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M22 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
      <span>Directories</span>
    </h1>
    <p class="mt-4 text-pretty text-base sm:text-lg leading-relaxed text-ink-secondary">
      Explore BulSU programs, campus offices, and recognized student organizations.
    </p>
  </div>

  <div class="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
    {#each filteredCollections as collection (collection.slug)}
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
        </div>
      </a>
    {:else}
      <p role="status" class="col-span-full py-6 text-sm text-ink-secondary">No matching directories. Try another search.</p>
    {/each}
  </div>
</div>
