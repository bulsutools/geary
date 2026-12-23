<script lang="ts">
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
    <button type="button" class="text-left font-semibold hover:text-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson" onclick={(event) => openDetails(row, event)}>{row.name}</button>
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
    <div bind:this={directoryEntries} class="space-y-2">
      <p class="text-xs text-ink-secondary" aria-live="polite">
        Showing {visible.length} of {rows.length}
      </p>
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
        <div>
          <dt class="font-semibold">{column.label}</dt>
          <dd>
            {#if column.key === 'details' && cellText(details.values[column.key]).includes(' · ')}
              {@const parts = cellText(details.values[column.key]).split(' · ').map((p) => p.trim()).filter(Boolean)}
              <ul class="mt-1 space-y-1.5">
                {#each parts as part, idx (`${idx}-${part}`)}
                  <li class="flex items-start gap-2">
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="mt-0.5 h-4 w-4 shrink-0 text-ink-secondary">
                      {#if dir.slug === 'campus-map-directory' && idx === 0}
                        <path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18ZM6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2M10 6h4M10 10h4M10 14h4M10 18h4" />
                      {:else if dir.slug === 'academic-calendar-ay-2026-2027' && idx === 0}
                        <rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" />
                      {:else if /\b(floor|flr|level|storey|ground|basement|\d+(st|nd|rd|th))\b/i.test(part)}
                        <path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z" /><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65M22 12.65l-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65" />
                      {:else if part.includes('@')}
                        <rect width="20" height="16" x="2" y="4" rx="2" /><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                      {:else if /\d{3,}/.test(part) && /^[+(\d\s\-.)]+$/.test(part)}
                        <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
                      {:else}
                        <circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" />
                      {/if}
                    </svg>
                    <span class="min-w-0 break-words">{part}</span>
                  </li>
                {/each}
              </ul>
            {:else}
              {@render cell(column, details)}
            {/if}
          </dd>
        </div>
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
  </EntryDetailsDialog>
{/if}
