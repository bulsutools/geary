<script lang="ts">
  import DirectoryRelatedRecords from '#lib/components/DirectoryRelatedRecords.svelte';
  import EntryDetailsDialog from '#lib/components/EntryDetailsDialog.svelte';
  import ContributionDialog from '#lib/components/ContributionDialog.svelte';
  import ContributionPrompt from '#lib/components/ContributionPrompt.svelte';
  import SeoHead from '#lib/components/SeoHead.svelte';
  import DirectoryHeader from '#lib/components/directories/DirectoryHeader.svelte';
  import DirectorySources from '#lib/components/directories/DirectorySources.svelte';
  import DirectoryLinkIcons from '#lib/components/directories/DirectoryLinkIcons.svelte';
  import { cellText, toDirectoryRow, type DirectoryColumn, type DirectoryRow } from '#lib/directory-columns';
  import { afterNavigate } from '$app/navigation';
  import { page } from '$app/state';
  import { tick } from 'svelte';
  import type { PageProps } from './$types';

  const { data }: PageProps = $props();
  const dir = $derived(data.directory);
  const rows = $derived(dir.records.map(toDirectoryRow));
  const visibleColumns = $derived(
    dir.columns.filter(({ type }) => !(
      (dir.slug === 'academic-calendar-ay-2026-2027' || dir.slug === 'university-documents') && type === 'links'
    )),
  );
  const linkedRecord = $derived(rows.find(({ id }) => id === page.url.searchParams.get('record')));
  const ogImageUrl = $derived(new URL('/og-image.png', data.siteOrigin).href);
  let directoryEntries = $state<HTMLDivElement>();
  let query = $state('');
  let filters = $state<Record<string, string>>({});
  let sort = $state('name');
  let descending = $state(false);
  let details = $state<DirectoryRow>();
  let detailsTrigger = $state<HTMLButtonElement>();
  let detailsOpen = $state(false);
  let contributionRecord = $state<DirectoryRow>();
  let contributionOpen = $state(false);
  let contributionTrigger = $state<HTMLElement>();
  const control = 'max-w-full min-w-0 rounded-lg border border-border-strong bg-surface-card px-3 py-2 text-sm';
  function suggestEdit(event: MouseEvent) {
    contributionRecord = linkedRecord;
    contributionTrigger = event.currentTarget as HTMLElement;
    contributionOpen = true;
  }
  function sortValue(row: DirectoryRow, key: string) {
    const value = row.values[key];
    return key === 'name' ? row.name : Array.isArray(value) ? String(value.length) : cellText(value);
  }
  const visible = $derived.by(() => {
    const needle = query.trim().toLowerCase();
    return rows.filter((row) =>
      (!needle || [row.name, row.subtitle, ...row.aliases, ...dir.columns.filter(({ type }) => type !== 'name')
        .map(({ key }) => cellText(row.values[key]))].join(' ').toLowerCase().includes(needle)) &&
      dir.columns.every(({ key, filter }) => !filter || !filters[key] || sortValue(row, key) === filters[key]))
      .sort((a, b) => sortValue(a, sort).localeCompare(sortValue(b, sort), undefined, { numeric: true }) * (descending ? -1 : 1));
  });
  afterNavigate(async () => {
    const id = linkedRecord?.id;
    if (!id) return;
    if (!visible.some((row) => row.id === id)) {
      query = '';
      filters = {};
    }
    await tick();
    if (linkedRecord?.id !== id) return;
    const target = Array.from(directoryEntries?.querySelectorAll<HTMLElement>('[data-linked-record]') ?? [])
      .find((element) => element.getClientRects().length > 0);
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: 'center', behavior: 'instant' });
  });

  function openDetails(row: DirectoryRow, event: MouseEvent) {
    details = row;
    detailsTrigger = event.currentTarget as HTMLButtonElement;
    detailsOpen = true;
  }
</script>

{#snippet cell(column: DirectoryColumn, row: DirectoryRow)}
  {@const value = row.values[column.key]}
  {#if column.type === 'name'}
    {#if dir.showEntryDetails}
      <button type="button" class="text-left font-semibold hover:text-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson" onclick={(event) => openDetails(row, event)}>{row.name}</button>
    {:else}
      <span class="font-semibold">{row.name}</span>
    {/if}
    {#if row.subtitle}<span class="block text-xs text-ink-secondary">{row.subtitle}</span>{/if}
  {:else if Array.isArray(value)}
    <DirectoryLinkIcons links={dir.slug === 'campus-map-directory' ? value.filter((l) => !l.url.startsWith('/map')) : value} />
  {:else}
    <span class="whitespace-pre-line break-words">{cellText(value) || '—'}</span>
  {/if}
{/snippet}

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

    {#if data.notesHtml}
      <div class="rounded-xl border border-border-subtle bg-surface-card p-4">
        <div class="geary-prose max-w-none! text-sm! text-ink-secondary! [&>*:last-child]:mb-0">
          {@html data.notesHtml}
        </div>
      </div>
    {/if}
    <div class="flex flex-wrap gap-2">
      <input type="search" aria-label="Search directory" placeholder="Search entries…" class={control} bind:value={query} />
      <select aria-label="Sort directory" class={control + ' md:hidden'} bind:value={sort}>
        {#each dir.columns as column (column.key)}<option value={column.key}>{column.label}</option>{/each}
      </select>
      <button type="button" class={control + ' md:hidden'} onclick={() => (descending = !descending)}>
        {descending ? 'Descending' : 'Ascending'}
      </button>
      {#each dir.columns.filter(({ filter, type }) => filter && type !== 'name' && type !== 'links') as column (column.key)}
        {@const options = [...new Set(rows.map((row) => sortValue(row, column.key)).filter(Boolean))].sort()}
        {#if options.length}
          <select aria-label={column.label} class={control} value={filters[column.key] ?? ''} onchange={(e) => (filters[column.key] = e.currentTarget.value)}>
            <option value="">All {column.label}</option>
            {#each options as option (option)}<option value={option}>{option}</option>{/each}
          </select>
        {/if}
      {/each}
    </div>
    <div bind:this={directoryEntries}>
      {#if visible.length}
        <div class="hidden overflow-x-auto rounded-xl border border-border-subtle bg-surface-card md:block">
          <table class="w-full text-left text-sm">
            <thead class="bg-surface-subtle text-xs">
              <tr>{#each visibleColumns as column (column.key)}
                <th scope="col" class="p-3" aria-sort={sort === column.key ? (descending ? 'descending' : 'ascending') : 'none'}>
                  <button type="button" class="font-semibold hover:text-brand-crimson" onclick={() => {
                    descending = sort === column.key ? !descending : false; sort = column.key;
                  }}>{column.label}{#if sort === column.key}<span aria-hidden="true"> {descending ? '↓' : '↑'}</span>{/if}</button>
                </th>
              {/each}</tr>
            </thead>
            <tbody class="divide-y divide-border-subtle">
              {#each visible as row (row.id)}
                {@const highlighted = row.id === linkedRecord?.id}
                <tr data-linked-record={highlighted ? '' : undefined} tabindex={highlighted ? -1 : undefined} class:bg-brand-crimson-wash={highlighted}>
                  {#each visibleColumns as column (column.key)}<td class="p-3 align-top">{@render cell(column, row)}</td>{/each}
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
        <div class="grid gap-3 md:hidden">
          {#each visible as row (row.id)}
            {@const highlighted = row.id === linkedRecord?.id}
            <div data-linked-record={highlighted ? '' : undefined} tabindex="-1"
              class={`space-y-2 rounded-xl border p-4 text-sm ${highlighted ? 'border-brand-crimson/40 bg-brand-crimson-wash' : 'border-border-subtle bg-surface-card'}`}>
              {#each visibleColumns as column (column.key)}
                <div>{#if column.type !== 'name'}<span class="block text-xs font-semibold text-ink-secondary">{column.label}</span>{/if}{@render cell(column, row)}</div>
              {/each}
            </div>
          {/each}
        </div>
      {:else}
        <p class="text-sm text-ink-secondary">No entries match your search.</p>
      {/if}
    </div>

    <DirectorySources sources={dir.sources} formattedDate={data.formattedDate} />
    <ContributionPrompt kind="directory" onSuggest={suggestEdit} />
  </div>
</div>

{#key dir.slug}
<ContributionDialog bind:open={contributionOpen} context={{ type: 'directory', slug: dir.slug, title: contributionRecord?.name ?? dir.title, entityId: contributionRecord ? dir.recordIdentities?.[contributionRecord.id] ?? 'record:' + dir.slug + ':' + contributionRecord.id : undefined }} siteKey={data.turnstileSiteKey} returnFocus={contributionTrigger} />
{/key}

{#if details}
  <EntryDetailsDialog bind:open={detailsOpen} title={details.name} description={details.subtitle || dir.title} origin="directory" returnFocus={detailsTrigger}>
    <dl class="mt-3 space-y-3 text-sm">
      {#each visibleColumns.filter(({ type }) => type !== 'name' && !(dir.slug === 'campus-map-directory' && type === 'links')) as column (column.key)}
        <div><dt class="font-semibold">{column.label}</dt><dd>{@render cell(column, details)}</dd></div>
      {/each}
    </dl>
    {@const contacts = data.officeContacts[dir.recordIdentities?.[details.id] ?? 'record:' + dir.slug + ':' + details.id] ?? []}
    {#if contacts.length > 0}
      <div class="mt-4 space-y-2 border-t border-border-subtle pt-3 text-sm">
        <h3 class="text-xs font-semibold uppercase tracking-wide text-ink-secondary">Contact</h3>
        {#each contacts as contact (contact.officeId)}
          <div class="space-y-0.5">
            <a href={`/directories/satellite-campus-offices?record=${encodeURIComponent(contact.officeId)}`} class="font-medium text-brand-crimson hover:underline">
              {contact.officeName}
            </a>
            {#if contact.phone}<p class="text-ink-secondary">{contact.phone}</p>{/if}
            {#each contact.emails as email (email)}
              <p><a href={`mailto:${email}`} class="text-ink-secondary hover:text-brand-crimson hover:underline">{email}</a></p>
            {/each}
          </div>
        {/each}
      </div>
    {/if}
    <div class="mt-4 flex flex-wrap gap-2">
      {#if dir.slug === 'campus-map-directory'}
        {@const mapLink = Array.isArray(details.values.links) ? details.values.links.find((l) => l.url.startsWith('/map')) : undefined}
        {#if mapLink}
          <a href={mapLink.url} class="inline-flex items-center rounded-lg bg-brand-crimson-solid px-3 py-2 text-sm font-semibold text-white hover:bg-brand-crimson-hover">
            View on Campus Map
          </a>
        {/if}
      {:else if dir.slug === 'academic-calendar-ay-2026-2027'}
        {@const calendarLink = Array.isArray(details.values.links) ? details.values.links.find((l) => l.url.startsWith('/calendar')) : undefined}
        {#if calendarLink}
          <a href={calendarLink.url} class="inline-flex items-center rounded-lg bg-brand-crimson-solid px-3 py-2 text-sm font-semibold text-white hover:bg-brand-crimson-hover">
            View on Academic Calendar
          </a>
        {/if}
      {:else if dir.slug === 'university-documents'}
        {@const docLink = Array.isArray(details.values.links) ? details.values.links.find((l) => l.url.startsWith('/documents')) : undefined}
        {#if docLink}
          <a href={docLink.url} class="inline-flex items-center rounded-lg bg-brand-crimson-solid px-3 py-2 text-sm font-semibold text-white hover:bg-brand-crimson-hover">
            View document
          </a>
        {/if}
      {/if}
      <button type="button" class="rounded-lg border border-border-subtle px-3 py-2 text-sm font-semibold" onclick={() => {
        contributionRecord = details;
        contributionTrigger = detailsTrigger;
        detailsOpen = false;
        contributionOpen = true;
      }}>Suggest an edit</button>
    </div>
    <DirectoryRelatedRecords actions={data.relationships[dir.recordIdentities?.[details.id] ?? 'record:' + dir.slug + ':' + details.id]} />
  </EntryDetailsDialog>
{/if}
