<script lang="ts">
  import ResourceActionLink from '#lib/components/ResourceActionLink.svelte';
  import EntryDetailsDialog from '#lib/components/EntryDetailsDialog.svelte';
  import type { OfficeRecord } from '#lib/directory-schema';
  import ContributionDialog from '#lib/components/ContributionDialog.svelte';
  import ContributionPrompt from '#lib/components/ContributionPrompt.svelte';
  import type { PageProps } from './$types';
  import { findDirectoryRecord } from '#lib/resource-links';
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

  let officeDetailsOpen = $state(false);
  let selectedOffice: OfficeRecord | undefined = $state();
  let officeTrigger: HTMLButtonElement | undefined = $state();
  function showOfficeDetails(record: OfficeRecord, event: MouseEvent) {
    selectedOffice = record;
    officeTrigger = event.currentTarget as HTMLButtonElement;
    officeDetailsOpen = true;
  }

  let contributionOpen = $state(false);
  let contributionTrigger: HTMLElement | undefined = $state();
  function suggestEdit(event: MouseEvent) {
    contributionTrigger = event.currentTarget as HTMLElement;
    contributionOpen = true;
  }

  const { data }: PageProps = $props();
  const dir = $derived(data.directory);
  const focusedRecord = $derived(findDirectoryRecord<{ id: string; name: string }>(
    dir.records, page.url.searchParams.get('record'),
  ));
  let focusHeading: HTMLHeadingElement | undefined = $state();
  $effect(() => {
    if (focusedRecord) focusHeading?.focus();
  });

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
    query = page.url.searchParams.get('q') ?? '';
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
      ? focusedRecord ? dir.records.filter((record) => record.id === focusedRecord.id) : filterStudentOrgs(dir.records, {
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
      ? focusedRecord ? dir.records.filter((record) => record.id === focusedRecord.id) : filterPrograms(dir.records, {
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
      ? focusedRecord ? dir.records.filter((record) => record.id === focusedRecord.id) : filterOffices(dir.records, {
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

    {#if focusedRecord}
      <div class="flex flex-wrap items-baseline justify-between gap-2">
        <h2 tabindex="-1" bind:this={focusHeading} class="text-lg font-semibold text-ink-primary">{focusedRecord.name}</h2>
        <a href={`/directories/${dir.slug}`} class="text-sm text-brand-crimson underline underline-offset-2">View all entries</a>
      </div>
    {/if}

    {#each data.procedureLinks as action (action.href)}
      <ResourceActionLink {action} origin="directory" />
    {/each}

    {#if !('isCustom' in dir) && dir.slug === 'student-organizations'}

      {#if !focusedRecord}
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
      {/if}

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

      {#if !focusedRecord}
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
      {/if}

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
      {#if !focusedRecord}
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
      {/if}

      {#if filteredOfficeRecords.length > 0}
        <OfficeDataTable
          onDetails={showOfficeDetails}
          records={filteredOfficeRecords}
          sort={officeSort}
          onSortChange={(v) => (officeSort = v)}
        />
        <OfficeRecordList records={filteredOfficeRecords} onDetails={showOfficeDetails} />
      {:else}
        <DirectoryEmptyState itemLabel="offices" onClear={clearFilters} />
      {/if}
    {:else if 'isCustom' in dir}
      {@const customFiltered = dir.records.filter((r) =>
        focusedRecord ? r.id === focusedRecord.id : !query.trim() || `${r.name} ${r.category ?? ''} ${r.details ?? ''}`.toLowerCase().includes(query.trim().toLowerCase()),
      )}
      {#if !focusedRecord}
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
      {/if}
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

{#if selectedOffice}
  <EntryDetailsDialog bind:open={officeDetailsOpen}
    title={selectedOffice.name} description={`${selectedOffice.campus} · ${selectedOffice.location}`}
    actions={data.officeActions[selectedOffice.id] ?? []} origin="directory" returnFocus={officeTrigger}
  >
    {#if selectedOffice.emails.length || selectedOffice.phone || selectedOffice.links.length}
      <ul aria-label="Office contact information" class="mt-3 space-y-2 break-words text-sm text-ink-secondary">
        {#each selectedOffice.emails as email (email)}
          <li><a href={`mailto:${email}`} class="hover:underline">{email}</a></li>
        {/each}
        {#if selectedOffice.phone}
          <li class="flex items-start gap-2">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="mt-0.5 h-4 w-4 shrink-0"><path d="M22 16.92v3a2 2 0 0 1-2.18 2A19.8 19.8 0 0 1 11.19 18a19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.09 3.18 2 2 0 0 1 4.08 1h3a2 2 0 0 1 2 1.72c.12.96.35 1.9.69 2.8a2 2 0 0 1-.45 2.11L8.05 8.9a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.9.34 1.84.57 2.8.69A2 2 0 0 1 22 16.92Z" /></svg>
            <span>{selectedOffice.phone}</span>
          </li>
        {/if}
        {#each selectedOffice.links as link (link.url)}
          <li class="flex items-start gap-2">
            {#if link.kind === 'facebook'}
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" class="mt-0.5 h-4 w-4 shrink-0"><path d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.5h3.05V9.4c0-3.03 1.79-4.7 4.54-4.7 1.31 0 2.68.24 2.68.24v2.97h-1.51c-1.49 0-1.95.93-1.95 1.89v2.26h3.32l-.53 3.5h-2.79V24C19.61 23.1 24 18.1 24 12.07Z" /></svg>
            {:else}
              <span aria-hidden="true" class="mt-0.5 h-4 w-4 shrink-0"></span>
            {/if}
            <a href={link.url} target="_blank" rel="noopener noreferrer" class="hover:underline">{link.label}</a>
          </li>
        {/each}
      </ul>
    {/if}
  </EntryDetailsDialog>
{/if}
