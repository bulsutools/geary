<script lang="ts">
  import ContributionDialog from '#lib/components/ContributionDialog.svelte';
  import ContributionPrompt from '#lib/components/ContributionPrompt.svelte';
  import type { PageProps } from './$types';
  import { page } from '$app/state';
  import SeoHead from '#lib/components/SeoHead.svelte';
  import DirectoryControls from '#lib/components/directories/DirectoryControls.svelte';
  import DirectoryDataTable from '#lib/components/directories/DirectoryDataTable.svelte';
  import DirectoryEmptyState from '#lib/components/directories/DirectoryEmptyState.svelte';
  import DirectoryHeader from '#lib/components/directories/DirectoryHeader.svelte';
  import DirectoryRecordList from '#lib/components/directories/DirectoryRecordList.svelte';
  import DirectorySources from '#lib/components/directories/DirectorySources.svelte';
  import ProgramControls from '#lib/components/directories/ProgramControls.svelte';
  import ProgramDataTable from '#lib/components/directories/ProgramDataTable.svelte';
  import ProgramGradeRequirements from '#lib/components/directories/ProgramGradeRequirements.svelte';
  import ProgramRecordList from '#lib/components/directories/ProgramRecordList.svelte';
  import OfficeControls from '#lib/components/directories/OfficeControls.svelte';
  import OfficeDataTable from '#lib/components/directories/OfficeDataTable.svelte';
  import OfficeRecordList from '#lib/components/directories/OfficeRecordList.svelte';
  import {
    filterOffices,
    filterPrograms,
    filterStudentOrgs,
    type OfficeSortOrder,
    type OrgScopeFilter,
    type OrgSortOrder,
    type ProgramExamTypeFilter,
    type ProgramSortOrder,
  } from '#lib/directories';

  let contributionOpen = $state(false);
  let contributionTrigger: HTMLElement | undefined = $state();
  function suggestEdit(event: MouseEvent) {
    contributionTrigger = event.currentTarget as HTMLElement;
    contributionOpen = true;
  }

  const { data }: PageProps = $props();
  const dir = $derived(data.directory);

  let query = $state(page.url.searchParams.get('q') ?? '');

  // Student Organizations state
  let scope = $state<OrgScopeFilter>('all');
  let category = $state('all');
  let orgCollege = $state('all');
  let orgSort = $state<OrgSortOrder>('name-asc');

  // BulSU Programs state
  let campus = $state('all');
  let programCollege = $state('all');
  let examType = $state<ProgramExamTypeFilter>('all');
  let newOnly = $state(false);
  let programSort = $state<ProgramSortOrder>('name-asc');

  // BulSU Offices state
  let officeCampus = $state('all');
  let officeSort = $state<OfficeSortOrder>('name-asc');

  $effect(() => {
    const paramQ = page.url.searchParams.get('q');
    if (paramQ !== null) {
      query = paramQ;
    }
  });

  function handleScopeChange(next: OrgScopeFilter) {
    scope = next;
    if (next === 'college-based') category = 'all';
    if (next === 'university-wide') orgCollege = 'all';
  }

  function handleCampusChange(next: string) {
    campus = next;
    if (next !== 'all' && next !== 'Malolos') {
      programCollege = 'all';
    }
  }

  function clearFilters() {
    query = '';
    scope = 'all';
    category = 'all';
    orgCollege = 'all';
    orgSort = 'name-asc';
    campus = 'all';
    programCollege = 'all';
    examType = 'all';
    newOnly = false;
    programSort = 'name-asc';
    officeCampus = 'all';
    officeSort = 'name-asc';
  }

  const filteredOrgRecords = $derived(
    !('isCustom' in dir) && dir.slug === 'student-organizations'
      ? filterStudentOrgs(dir.records, {
          query,
          scope,
          category,
          college: orgCollege,
          sort: orgSort,
        })
      : [],
  );

  const filteredProgramRecords = $derived(
    !('isCustom' in dir) && dir.slug === 'bulsu-programs'
      ? filterPrograms(dir.records, {
          query,
          campus,
          college: programCollege,
          examType,
          newOnly,
          sort: programSort,
        })
      : [],
  );

  const filteredOfficeRecords = $derived(
    !('isCustom' in dir) && dir.slug === 'bulsu-offices'
      ? filterOffices(dir.records, {
          query,
          campus: officeCampus,
          sort: officeSort,
        })
      : [],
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
      onSuggest={suggestEdit}
      title={dir.title}
      description={dir.description}
      formattedDate={data.formattedDate}
      pageUrl={data.directoryUrl}
      freshness={data.freshness}
      verifiedBy={dir.verifiedBy}
    />

    {#if !('isCustom' in dir) && dir.slug === 'student-organizations'}
      <DirectoryControls
        {query}
        {scope}
        {category}
        college={orgCollege}
        sort={orgSort}
        categories={data.categories}
        colleges={data.colleges}
        totalCount={dir.records.length}
        filteredCount={filteredOrgRecords.length}
        onQueryChange={(v) => (query = v)}
        onScopeChange={handleScopeChange}
        onCategoryChange={(v) => (category = v)}
        onCollegeChange={(v) => (orgCollege = v)}
        onSortChange={(v) => (orgSort = v)}
        onClear={clearFilters}
      />

      {#if filteredOrgRecords.length > 0}
        <DirectoryDataTable
          records={filteredOrgRecords}
          sort={orgSort}
          onSortChange={(v) => (orgSort = v)}
        />
        <DirectoryRecordList records={filteredOrgRecords} />
      {:else}
        <DirectoryEmptyState itemLabel="organizations" onClear={clearFilters} />
      {/if}
    {:else if !('isCustom' in dir) && dir.slug === 'bulsu-programs'}
      <ProgramGradeRequirements />

      <ProgramControls
        {query}
        {campus}
        college={programCollege}
        {examType}
        {newOnly}
        sort={programSort}
        campuses={data.campuses}
        colleges={data.colleges}
        totalCount={dir.records.length}
        filteredCount={filteredProgramRecords.length}
        onQueryChange={(v) => (query = v)}
        onCampusChange={handleCampusChange}
        onCollegeChange={(v) => (programCollege = v)}
        onExamTypeChange={(v) => (examType = v)}
        onNewOnlyChange={(v) => (newOnly = v)}
        onSortChange={(v) => (programSort = v)}
        onClear={clearFilters}
      />

      {#if filteredProgramRecords.length > 0}
        <ProgramDataTable
          records={filteredProgramRecords}
          sort={programSort}
          onSortChange={(v) => (programSort = v)}
        />
        <ProgramRecordList records={filteredProgramRecords} />
      {:else}
        <DirectoryEmptyState itemLabel="programs" onClear={clearFilters} />
      {/if}
    {:else if !('isCustom' in dir) && dir.slug === 'bulsu-offices'}
      <OfficeControls
        {query}
        campus={officeCampus}
        sort={officeSort}
        campuses={data.campuses}
        totalCount={dir.records.length}
        filteredCount={filteredOfficeRecords.length}
        onQueryChange={(v) => (query = v)}
        onCampusChange={(v) => (officeCampus = v)}
        onSortChange={(v) => (officeSort = v)}
        onClear={clearFilters}
      />

      {#if filteredOfficeRecords.length > 0}
        <OfficeDataTable
          records={filteredOfficeRecords}
          sort={officeSort}
          onSortChange={(v) => (officeSort = v)}
        />
        <OfficeRecordList records={filteredOfficeRecords} />
      {:else}
        <DirectoryEmptyState itemLabel="offices" onClear={clearFilters} />
      {/if}
    {:else if 'isCustom' in dir}
      {@const customFiltered = dir.records.filter((r) =>
        !query.trim() || `${r.name} ${r.category ?? ''} ${r.details ?? ''}`.toLowerCase().includes(query.trim().toLowerCase()),
      )}
      <div class="flex flex-wrap items-center justify-between gap-2">
        <input
          type="search"
          bind:value={query}
          placeholder={`Search ${dir.title.toLowerCase()}...`}
          class="h-10 w-full max-w-xs rounded-lg border border-border-strong bg-surface-card px-3 text-sm text-ink-primary placeholder:text-ink-muted"
        />
        <p class="text-xs text-ink-muted">
          Showing <span class="font-semibold text-ink-primary">{customFiltered.length}</span> of {dir.records.length} entries
        </p>
      </div>
      {#if customFiltered.length > 0}
        <div class="overflow-hidden rounded-xl border border-border-subtle bg-surface-card">
          <table class="w-full text-left text-sm">
            <thead class="border-b border-border-subtle bg-surface-subtle/60 text-xs uppercase text-ink-muted">
              <tr>
                <th class="px-4 py-3">Name</th>
                <th class="px-4 py-3">Details</th>
                <th class="px-4 py-3 text-right">Links</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-border-subtle">
              {#each customFiltered as rec (rec.id)}
                <tr>
                  <td class="px-4 py-3 font-medium text-ink-primary">{rec.name}</td>
                  <td class="px-4 py-3 text-xs text-ink-secondary">{[rec.category, rec.details].filter(Boolean).join(' · ') || '—'}</td>
                  <td class="px-4 py-3 text-right text-xs">
                    {#each rec.links as link (link.url)}
                      <a href={link.url} target="_blank" rel="noopener noreferrer" class="text-brand-crimson hover:underline">{link.label}</a>
                    {/each}
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {:else}
        <DirectoryEmptyState itemLabel="entries" onClear={clearFilters} />
      {/if}
    {/if}

    <DirectorySources sources={dir.sources} formattedDate={data.formattedDate} />
    <ContributionPrompt kind="directory" onSuggest={suggestEdit} />
  </div>
</div>

{#key dir.slug}
<ContributionDialog bind:open={contributionOpen} context={{ type: 'directory', slug: dir.slug, title: dir.title }} siteKey={data.turnstileSiteKey} returnFocus={contributionTrigger} />
{/key}
