<script lang="ts">
  import type { PageProps } from './$types';
  import { page } from '$app/state';
  import SeoHead from '#lib/components/SeoHead.svelte';
  import DirectoryControls from '#lib/components/directories/DirectoryControls.svelte';
  import DirectoryDataTable from '#lib/components/directories/DirectoryDataTable.svelte';
  import DirectoryEmptyState from '#lib/components/directories/DirectoryEmptyState.svelte';
  import DirectoryHeader from '#lib/components/directories/DirectoryHeader.svelte';
  import DirectoryRecordList from '#lib/components/directories/DirectoryRecordList.svelte';
  import DirectorySources from '#lib/components/directories/DirectorySources.svelte';
  import { filterStudentOrgs, type OrgScopeFilter, type OrgSortOrder } from '#lib/directories';

  const { data }: PageProps = $props();
  const dir = $derived(data.directory);

  let query = $state(page.url.searchParams.get('q') ?? '');
  let scope = $state<OrgScopeFilter>('all');
  let category = $state('all');
  let college = $state('all');
  let sort = $state<OrgSortOrder>('name-asc');

  $effect(() => {
    const paramQ = page.url.searchParams.get('q');
    if (paramQ !== null) {
      query = paramQ;
    }
  });

  function handleScopeChange(next: OrgScopeFilter) {
    scope = next;
    if (next === 'college-based') category = 'all';
    if (next === 'university-wide') college = 'all';
  }

  function clearFilters() {
    query = '';
    scope = 'all';
    category = 'all';
    college = 'all';
    sort = 'name-asc';
  }

  const filteredRecords = $derived(
    filterStudentOrgs(dir.records, {
      query,
      scope,
      category,
      college,
      sort,
    }),
  );

  const ogImageUrl = $derived(new URL('/og-image.png', data.siteOrigin).href);
</script>

<SeoHead
  title={`${dir.title} - Geary`}
  description={dir.description}
  canonicalUrl={data.directoryUrl}
  {ogImageUrl}
  ogImageAlt={`${dir.title} - Geary BulSU Directory`}
  jsonLd={data.jsonLd}
/>

<div class="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-12">
  <div class="space-y-6">
    <DirectoryHeader
      title={dir.title}
      description={dir.description}
      formattedDate={data.formattedDate}
      freshness={data.freshness}
      verifiedBy={dir.verifiedBy}
    />

    <DirectoryControls
      {query}
      {scope}
      {category}
      {college}
      {sort}
      categories={data.categories}
      colleges={data.colleges}
      totalCount={dir.records.length}
      filteredCount={filteredRecords.length}
      onQueryChange={(v) => (query = v)}
      onScopeChange={handleScopeChange}
      onCategoryChange={(v) => (category = v)}
      onCollegeChange={(v) => (college = v)}
      onSortChange={(v) => (sort = v)}
      onClear={clearFilters}
    />

    {#if filteredRecords.length > 0}
      <DirectoryDataTable records={filteredRecords} {sort} onSortChange={(v) => (sort = v)} />
      <DirectoryRecordList records={filteredRecords} />
    {:else}
      <DirectoryEmptyState onClear={clearFilters} />
    {/if}

    <DirectorySources sources={dir.sources} formattedDate={data.formattedDate} />
  </div>
</div>
