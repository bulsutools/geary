<script lang="ts">
  import type { PageProps } from './$types';
  import SeoHead from '#lib/components/SeoHead.svelte';
  import { getDocumentCategoryMeta } from '#lib/documents';
  import { buildBreadcrumbJsonLd } from '#lib/seo';
  import { CATEGORY_ICON_PATHS } from '../../data/categories';

  const { data }: PageProps = $props();

  type SortKey = 'name' | 'category' | 'fee' | 'time';
  let sort = $state<SortKey>('name');
  let descending = $state(false);

  const columns: { key: SortKey; label: string; className?: string }[] = [
    { key: 'name', label: 'Document' },
    { key: 'category', label: 'Category', className: 'w-44' },
    { key: 'fee', label: 'Fee', className: 'w-36' },
    { key: 'time', label: 'Processing Time', className: 'w-40' },
  ];

  function sortValue(doc: (typeof data.documents)[number], key: SortKey): string {
    switch (key) {
      case 'name':
        return doc.name;
      case 'category':
        return getDocumentCategoryMeta(doc.category).title;
      case 'fee':
        return doc.summary?.fee ?? '';
      case 'time':
        return doc.summary?.processingTime ?? '';
    }
  }

  const sortedDocuments = $derived(
    [...data.documents].sort(
      (a, b) =>
        sortValue(a, sort).localeCompare(sortValue(b, sort), undefined, { numeric: true }) *
        (descending ? -1 : 1),
    ),
  );

  function toggleSort(key: SortKey) {
    if (sort === key) {
      descending = !descending;
    } else {
      sort = key;
      descending = false;
    }
  }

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
  <div class="mx-auto mb-10 max-w-3xl text-center">
    <h1 class="inline-flex items-center justify-center gap-3 font-heading text-3xl sm:text-5xl font-extrabold leading-[1.1] tracking-[-0.03em] text-ink-primary">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-8 w-8 shrink-0 text-brand-crimson sm:h-10 sm:w-10">
        <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z M14 2v4a2 2 0 0 0 2 2h4 M9 13h6 M9 17h6" />
      </svg>
      <span>Documents</span>
    </h1>
    <p class="mt-4 text-pretty text-base sm:text-lg leading-relaxed text-ink-secondary">
      Find the requirements, fees, and steps for requesting BulSU documents.
    </p>
  </div>

  <div class="hidden overflow-x-auto rounded-xl border border-border-subtle bg-surface-card md:block">
    <table class="w-full text-left text-sm">
      <thead class="bg-surface-subtle text-xs">
        <tr>
          {#each columns as column (column.key)}
            <th
              scope="col"
              class={`p-3.5 ${column.className ?? ''}`}
              aria-sort={sort === column.key ? (descending ? 'descending' : 'ascending') : 'none'}
            >
              <button
                type="button"
                onclick={() => toggleSort(column.key)}
                class="cursor-pointer font-semibold text-ink-primary hover:text-brand-crimson"
              >
                {column.label}{#if sort === column.key}<span aria-hidden="true"> {descending ? '↓' : '↑'}</span>{/if}
              </button>
            </th>
          {/each}
        </tr>
      </thead>
      <tbody class="divide-y divide-border-subtle">
        {#each sortedDocuments as doc (doc.slug)}
          {@const categoryMeta = getDocumentCategoryMeta(doc.category)}
          <tr class="transition-colors hover:bg-surface-subtle/50">
            <td class="p-3.5 align-top">
              <a href={`/documents/${doc.slug}`} class="group flex items-start gap-3">
                <span class="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-crimson-wash text-brand-crimson">
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4">
                    <path d={CATEGORY_ICON_PATHS[categoryMeta.icon]} />
                  </svg>
                </span>
                <span class="min-w-0">
                  <span class="block font-heading font-semibold text-ink-primary transition-colors group-hover:text-brand-crimson">
                    {doc.name}
                  </span>
                  <span class="mt-0.5 block line-clamp-1 text-xs text-ink-secondary">
                    {doc.shortDescription}
                  </span>
                </span>
              </a>
            </td>
            <td class="p-3.5 align-top text-xs text-ink-secondary">{categoryMeta.title}</td>
            <td class="p-3.5 align-top text-xs text-ink-secondary">{doc.summary?.fee || '—'}</td>
            <td class="p-3.5 align-top text-xs text-ink-secondary">{doc.summary?.processingTime || '—'}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>

  <div role="group" aria-label="Sort documents" class="mb-3 flex flex-wrap items-center gap-1.5 md:hidden">
    {#each columns as column (column.key)}
      <button
        type="button"
        aria-pressed={sort === column.key}
        onclick={() => toggleSort(column.key)}
        class={`cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-brand-crimson ${
          sort === column.key
            ? 'border-brand-crimson-solid bg-brand-crimson-solid text-white'
            : 'border-border-subtle bg-surface-card text-ink-secondary hover:border-brand-crimson'
        }`}
      >
        {column.label}{#if sort === column.key}<span aria-hidden="true"> {descending ? '↓' : '↑'}</span>{/if}
      </button>
    {/each}
  </div>

  <div class="divide-y divide-border-subtle overflow-hidden rounded-xl border border-border-subtle bg-surface-card md:hidden">
    {#each sortedDocuments as doc (doc.slug)}
      {@const categoryMeta = getDocumentCategoryMeta(doc.category)}
      <a href={`/documents/${doc.slug}`} class="flex items-start gap-3 p-4 transition-colors hover:bg-surface-subtle/60">
        <span class="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-crimson-wash text-brand-crimson">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4">
            <path d={CATEGORY_ICON_PATHS[categoryMeta.icon]} />
          </svg>
        </span>
        <span class="min-w-0 flex-1">
          <span class="block font-heading text-sm font-semibold text-ink-primary">{doc.name}</span>
          <span class="mt-0.5 block line-clamp-1 text-xs text-ink-secondary">{doc.shortDescription}</span>
          <span class="mt-2 flex flex-wrap items-start justify-start gap-x-3 gap-y-1 text-xs text-ink-muted">
            <span class="flex min-w-0 items-start gap-1.5">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="mt-px size-3.5 shrink-0">
                <path d="M20 13 13 20 4 11V4h7l9 9Z" /><path d="M8 8h.01" />
              </svg>
              <span class="min-w-0 break-words"><span class="sr-only">Category </span>{categoryMeta.title}</span>
            </span>
            <span class="flex min-w-0 items-start gap-1.5">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="mt-px size-3.5 shrink-0">
                <rect x="3" y="6" width="18" height="12" rx="2" /><circle cx="12" cy="12" r="2" /><path d="M7 12h.01m10 0h.01" />
              </svg>
              <span class="min-w-0 break-words"><span class="sr-only">Fee </span>{doc.summary?.fee || '—'}</span>
            </span>
            <span class="flex min-w-0 items-start gap-1.5">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="mt-px size-3.5 shrink-0">
                <circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" />
              </svg>
              <span class="min-w-0 break-words"><span class="sr-only">Processing time </span>{doc.summary?.processingTime || '—'}</span>
            </span>
          </span>
        </span>
      </a>
    {/each}
  </div>
</div>
