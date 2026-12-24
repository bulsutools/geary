<script lang="ts">
  import { page } from '$app/state';
  import { untrack } from 'svelte';
  import { parseFreshnessFilter } from '#lib/freshness';
  import { FRESHNESS_FILTER_OPTIONS, freshnessSortValue, matchesFreshnessFilter } from '#lib/admin-freshness';
  import ManagementToolbar from '#lib/components/admin/ManagementToolbar.svelte';
  import ManagementTable from '#lib/components/admin/ManagementTable.svelte';
  import RowActions from '#lib/components/admin/RowActions.svelte';
  import FreshnessIndicator from '#lib/components/admin/FreshnessIndicator.svelte';
  import { control, primaryAction, recordLink } from '#lib/components/admin/management-styles';
  import { DOCUMENT_CATEGORIES } from '#lib/document-schema';
  import type { ActionData, PageData } from './$types';

  const { data, form }: { data: PageData; form: ActionData } = $props();
  let query = $state('');
  let categoryFilter = $state('all');
  let freshnessFilter = $state(untrack(() => parseFreshnessFilter(page.url.searchParams.get('freshness'))));
  let sortBy = $state<'name' | 'updated-desc' | 'freshness-asc'>('name');

  let pageIndex = $state(0);
  const filtersActive = $derived(Boolean(query.trim()) || categoryFilter !== 'all' || freshnessFilter !== 'all');
  const firstPage = () => (pageIndex = 0);

  function clearFilters() {
    query = '';
    categoryFilter = 'all';
    freshnessFilter = 'all';
    firstPage();
  }

  const filtered = $derived.by(() => {
    const q = query.trim().toLowerCase();
    const list = data.documents.filter((doc) => {
      if (categoryFilter !== 'all' && doc.category !== categoryFilter) return false;
      if (!matchesFreshnessFilter(doc.freshness, freshnessFilter)) return false;
      if (!q) return true;
      return (
        doc.name.toLowerCase().includes(q) ||
        doc.slug.toLowerCase().includes(q) ||
        doc.categoryTitle.toLowerCase().includes(q)
      );
    });
    if (sortBy === 'updated-desc') {
      return [...list].sort((a, b) => b.updatedDate.localeCompare(a.updatedDate));
    }
    if (sortBy === 'freshness-asc') {
      return [...list].sort((a, b) => freshnessSortValue(a.freshness) - freshnessSortValue(b.freshness));
    }
    return [...list].sort((a, b) => a.name.localeCompare(b.name));
  });
</script>

<div class="space-y-4">
  {#if form?.error}
    <p role="alert" class="rounded-lg border border-brand-crimson/30 bg-brand-crimson-wash px-4 py-3 text-sm text-brand-crimson">{form.error}</p>
  {/if}

  <ManagementToolbar bind:query searchLabel="Search documents" onSearch={firstPage} onReset={filtersActive ? clearFilters : undefined}>
    {#snippet actions()}
      <a href="/admin/documents/new" class={primaryAction}>New document</a>
    {/snippet}
    {#snippet filters()}
      <select bind:value={categoryFilter} onchange={firstPage} aria-label="Filter by category" class={control}>
        <option value="all">All categories</option>
        {#each DOCUMENT_CATEGORIES as cat (cat.slug)}
          <option value={cat.slug}>{cat.title}</option>
        {/each}
      </select>
      <select bind:value={freshnessFilter} onchange={firstPage} aria-label="Filter by freshness" class={control}>
        {#each FRESHNESS_FILTER_OPTIONS as option (option.value)}
          <option value={option.value}>{option.label}</option>
        {/each}
      </select>
      <select bind:value={sortBy} onchange={firstPage} aria-label="Sort documents" class={control}>
        <option value="name">Sort: Name (A–Z)</option>
        <option value="updated-desc">Sort: Recently updated</option>
        <option value="freshness-asc">Sort: Least fresh first</option>
      </select>
    {/snippet}
  </ManagementToolbar>

  <ManagementTable
    label="Documents"
    rows={filtered}
    rowKey={(doc) => doc.slug}
    columns={['Document', 'Category', 'Fee / Time', 'Freshness', 'Updated', { label: 'Actions', class: 'w-20 text-right' }]}
    empty="No documents yet."
    noResults={filtersActive && data.documents.length > 0}
    bind:pageIndex
  >
    {#snippet cells(doc)}
      {@const href = `/admin/documents/${doc.slug}`}
      <td class="min-w-56">
        <a {href} class={recordLink}>{doc.name}</a>
        <p class="mt-0.5 max-w-52 truncate text-xs text-ink-muted sm:max-w-80" title={`/documents/${doc.slug}`}>/documents/{doc.slug}</p>
      </td>
      <td class="text-ink-secondary">{doc.categoryTitle}</td>
      <td class="min-w-32 text-xs text-ink-secondary">{[doc.fee, doc.processingTime].filter(Boolean).join(' · ') || '—'}</td>
      <td><FreshnessIndicator freshness={doc.freshness} /></td>
      <td class="whitespace-nowrap text-ink-secondary">{doc.updatedDate}</td>
      <td class="text-right">
        <RowActions label={doc.name} editHref={href} action="?/delete" fields={{ slug: doc.slug }} confirmation="Delete this document?" />
      </td>
    {/snippet}
  </ManagementTable>
</div>
