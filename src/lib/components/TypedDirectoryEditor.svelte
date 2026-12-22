<script lang="ts">
  import { getContext } from 'svelte';
  import { enhance } from '$app/forms';
  import { workspaceHeaderActions, type RegisterWorkspaceActions } from '#lib/components/admin/workspace-header';
  import DirectoryRelationships from './DirectoryRelationships.svelte';
  import DirectoryLinkIcons from './directories/DirectoryLinkIcons.svelte';
  import DirectorySources from './directories/DirectorySources.svelte';
  import { formatArticleDate } from '#lib/articles';
  import { getArticleFreshness } from '#lib/freshness';
  import { cellText, toDirectoryRow, type DirectoryColumn, type DirectoryRow } from '#lib/directory-columns';
  import type { DirectoryWithLayout } from '#lib/server/repositories/directories';
  import type { LocationEditRecord } from '#lib/server/directories/location-editor';
  import { structuredCollection } from '#lib/directory-collections';

  const { directory, record, saved, error }: { directory: DirectoryWithLayout; record?: LocationEditRecord; saved?: boolean; error?: string } = $props();
  const definition = $derived(structuredCollection(directory.slug)!);
  const allRows = $derived(directory.records.map(toDirectoryRow));
  const visibleColumns = $derived(
    directory.columns.filter(({ type }) => !(
      (directory.slug === 'academic-calendar-ay-2026-2027' || directory.slug === 'university-documents') && type === 'links'
    )),
  );

  let query = $state('');
  let filters = $state<Record<string, string>>({});
  let sort = $state('name');
  let descending = $state(false);

  function sortValue(row: DirectoryRow, key: string) {
    const value = row.values[key];
    return key === 'name' ? row.name : Array.isArray(value) ? String(value.length) : cellText(value);
  }

  const rows = $derived.by(() => {
    const needle = query.trim().toLowerCase();
    return allRows
      .filter((row) =>
        (!needle || [row.name, row.subtitle, ...row.aliases, ...directory.columns.filter(({ type }) => type !== 'name')
          .map(({ key }) => cellText(row.values[key]))].join(' ').toLowerCase().includes(needle)) &&
        directory.columns.every(({ key, filter }) => !filter || !filters[key] || sortValue(row, key) === filters[key]))
      .sort((a, b) => sortValue(a, sort).localeCompare(sortValue(b, sort), undefined, { numeric: true }) * (descending ? -1 : 1));
  });

  const updatedDate = $derived(new Date(directory.updatedDate));
  const formattedDate = $derived(formatArticleDate(updatedDate));
  const freshness = $derived(getArticleFreshness({
    updatedDate,
    category: 'campus',
    body: '',
    freshnessMode: 'time-sensitive',
  }));

  const field = 'w-full min-w-0 rounded-lg border border-border-strong bg-canvas-paper px-3 py-2 text-sm';
  const control = 'max-w-full min-w-0 rounded-lg border border-border-strong bg-surface-card px-3 py-2 text-sm text-ink-primary';

  const editHref = (id: string) =>
    '?record=' + encodeURIComponent(id) + (directory.slug === 'academic-calendar-ay-2026-2027' ? '&event=' + encodeURIComponent(id) : '');

  const registerHeader = getContext<RegisterWorkspaceActions>(workspaceHeaderActions);
  $effect(() => {
    return registerHeader(typedHeaderActions, undefined, { title: 'Edit Directory', backHref: '/admin/directories' });
  });
</script>

{#snippet typedHeaderActions()}
  <div class="flex items-center gap-2">
    <a href={`/directories/${directory.slug}`} target="_blank" rel="noopener noreferrer" class="inline-flex h-9 items-center rounded-lg border border-border-subtle px-3 text-xs font-semibold text-ink-secondary hover:border-brand-crimson hover:text-brand-crimson">View public</a>
    <a href={definition.editor} class="inline-flex h-9 items-center rounded-lg border border-border-subtle px-3 text-xs font-semibold text-ink-primary hover:border-brand-crimson hover:text-brand-crimson">Open specialized editor</a>
  </div>
{/snippet}

{#snippet cell(column: DirectoryColumn, row: DirectoryRow)}
  {@const value = row.values[column.key]}
  {#if column.type === 'name'}
    <a href={editHref(row.id)} class="font-semibold text-ink-primary hover:text-brand-crimson">{row.name}</a>
    {#if row.subtitle}<span class="block text-xs text-ink-secondary">{row.subtitle}</span>{/if}
  {:else if Array.isArray(value)}
    <DirectoryLinkIcons links={directory.slug === 'campus-map-directory' ? value.filter((l) => !l.url.startsWith('/map')) : value} />
  {:else}
    <span class="whitespace-pre-line break-words text-ink-secondary">{cellText(value) || '—'}</span>
  {/if}
{/snippet}

<div class="mx-auto w-full max-w-5xl min-w-0 space-y-6 pb-8">
  <header class="space-y-2.5 border-b border-border-subtle pb-4">
    <h1 class="font-heading text-3xl font-bold tracking-tight text-ink-primary sm:text-4xl">{directory.title}</h1>
    <p class="text-base leading-relaxed text-ink-secondary">{directory.description}</p>
    <div class="flex flex-wrap items-center gap-2.5 text-xs text-ink-muted">
      <span>Last Updated: {formattedDate}</span>
      <span class="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold {freshness.status === 'current' ? 'bg-emerald-500/15 text-emerald-700 [.dark_&]:text-emerald-300' : freshness.status === 'aging' ? 'bg-amber-500/15 text-amber-700 [.dark_&]:text-amber-300' : 'bg-brand-crimson-wash text-brand-crimson'}">
        {freshness.score}% fresh
      </span>
      <span title="Essential system directory — cannot be deleted" class="inline-flex rounded-full bg-surface-subtle px-2.5 py-0.5 text-[11px] font-medium text-ink-secondary">
        Essential
      </span>
      <span class="ml-auto">{query.trim() ? `${rows.length} of ` : ''}{allRows.length} {allRows.length === 1 ? 'record' : 'records'}</span>
    </div>
  </header>

  {#if saved}<p role="status" class="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-700 [.dark_&]:text-emerald-300">Record saved.</p>{/if}
  {#if error}<p role="alert" class="rounded-lg border border-brand-crimson/30 bg-brand-crimson-wash px-4 py-2 text-sm text-brand-crimson">{error}</p>{/if}

  {#if record}
    <form method="POST" action={`?/saveTypedRecord&record=${encodeURIComponent(record.id)}`} use:enhance={() => async ({ update }) => update({ reset: false })} class="space-y-3 rounded-xl border border-border-subtle bg-surface-card p-5">
      <div class="flex items-center justify-between gap-2">
        <h2 class="font-heading text-lg font-semibold text-ink-primary">{record.name}</h2>
        <a href={'/admin/directories/' + directory.slug} class="text-xs font-medium text-ink-secondary hover:text-brand-crimson">Close record</a>
      </div>
      <input type="hidden" name="recordId" value={record.id} />
      {#each record.fields as item (record.id + item.key)}
        <label class="grid gap-1 text-sm text-ink-primary">{item.label}
          {#if item.type === 'checkbox'}
            <input type="checkbox" name={item.key} checked={item.value === true} class="h-4 w-4 accent-brand-crimson" />
          {:else if item.type === 'select'}
            <select class={field} name={item.key} value={String(item.value)}>
              {#each item.options ?? [] as option (option.value)}
                <option value={option.value}>{option.label}</option>
              {/each}
            </select>
          {:else if item.type === 'textarea'}
            <textarea class={field} name={item.key} rows="3">{String(item.value)}</textarea>
          {:else}
            <input class={field} name={item.key} type={item.type} step={item.type === 'number' ? 'any' : undefined} value={String(item.value)} />
          {/if}
        </label>
      {/each}
      <div class="flex gap-3 pt-1">
        <button type="submit" class="cursor-pointer rounded-lg bg-brand-crimson-solid px-4 py-2 text-sm font-semibold text-white hover:bg-brand-crimson-hover">Save record</button>
        <a href={'/admin/directories/' + directory.slug} class="inline-flex items-center rounded-lg border border-border-subtle px-3 py-2 text-sm text-ink-secondary hover:border-brand-crimson">Close record</a>
      </div>
    </form>
    <DirectoryRelationships entityId={directory.recordIdentities?.[record.id] ?? ''} />
  {/if}

  <div class="flex flex-wrap gap-2">
    <input type="search" aria-label="Search records" placeholder="Search records…" class={control + ' w-full sm:w-64'} bind:value={query} />
    <select aria-label="Sort directory" class={control + ' md:hidden'} bind:value={sort}>
      {#each visibleColumns as column (column.key)}<option value={column.key}>{column.label}</option>{/each}
    </select>
    <button type="button" class={control + ' md:hidden'} onclick={() => (descending = !descending)}>
      {descending ? 'Descending' : 'Ascending'}
    </button>
    {#each directory.columns.filter(({ filter, type }) => filter && type !== 'name' && type !== 'links') as column (column.key)}
      {@const options = [...new Set(allRows.map((row) => sortValue(row, column.key)).filter(Boolean))].sort()}
      {#if options.length}
        <select aria-label={column.label} class={control} value={filters[column.key] ?? ''} onchange={(e) => (filters[column.key] = e.currentTarget.value)}>
          <option value="">All {column.label}</option>
          {#each options as option (option)}<option value={option}>{option}</option>{/each}
        </select>
      {/if}
    {/each}
  </div>

  {#if rows.length}
    <div class="hidden overflow-x-auto rounded-xl border border-border-subtle bg-surface-card md:block">
      <table class="w-full text-left text-sm">
        <thead class="bg-surface-subtle text-xs">
          <tr>
            {#each visibleColumns as column (column.key)}
              <th scope="col" class="p-3" aria-sort={sort === column.key ? (descending ? 'descending' : 'ascending') : 'none'}>
                <button type="button" class="cursor-pointer font-semibold text-ink-primary hover:text-brand-crimson" onclick={() => {
                  descending = sort === column.key ? !descending : false;
                  sort = column.key;
                }}>
                  {column.label}{#if sort === column.key}<span aria-hidden="true"> {descending ? '↓' : '↑'}</span>{/if}
                </button>
              </th>
            {/each}
            <th scope="col" class="w-16 p-3 text-right"><span class="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody class="divide-y divide-border-subtle">
          {#each rows as row (row.id)}
            <tr class={record?.id === row.id ? 'bg-brand-crimson-wash/50' : 'hover:bg-surface-subtle/50'}>
              {#each visibleColumns as column (column.key)}
                <td class="p-3 align-top">{@render cell(column, row)}</td>
              {/each}
              <td class="p-3 text-right align-top">
                <a class="text-xs font-semibold text-brand-crimson hover:underline" href={editHref(row.id)}>Edit</a>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
    <div class="grid gap-3 md:hidden">
      {#each rows as row (row.id)}
        <div class={`space-y-2 rounded-xl border p-4 text-sm ${record?.id === row.id ? 'border-brand-crimson/40 bg-brand-crimson-wash/40' : 'border-border-subtle bg-surface-card'}`}>
          {#each visibleColumns as column (column.key)}
            <div>
              {#if column.type !== 'name'}<span class="block text-xs font-semibold text-ink-secondary">{column.label}</span>{/if}
              {@render cell(column, row)}
            </div>
          {/each}
          <a class="inline-block pt-1 text-xs font-semibold text-brand-crimson hover:underline" href={editHref(row.id)}>Edit</a>
        </div>
      {/each}
    </div>
  {:else}
    <p class="rounded-xl border border-border-subtle bg-surface-card p-6 text-sm text-ink-secondary">No entries match your search.</p>
  {/if}

  <DirectorySources sources={directory.sources} {formattedDate} />
</div>
