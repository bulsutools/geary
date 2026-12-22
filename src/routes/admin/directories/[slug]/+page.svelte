<script lang="ts">
  import AdminCalendarEditor from '#lib/components/AdminCalendarEditor.svelte';
  import AdminDocumentEditor from '#lib/components/AdminDocumentEditor.svelte';
  import DirectoryRelationships from '#lib/components/DirectoryRelationships.svelte';
  import TypedDirectoryEditor from '#lib/components/TypedDirectoryEditor.svelte';
  import { enhance } from '$app/forms';
  import { page } from '$app/state';
  import { getContext, onMount, tick, untrack } from 'svelte';
  import { workspaceHeaderActions, type RegisterWorkspaceActions } from '#lib/components/admin/workspace-header';
  import { Dialog, DropdownMenu, Tabs } from 'bits-ui';
  import { CATEGORY_ICONS } from '../../../../data/categories';
  import { cellText, toDirectoryRow, type DirectoryColumn, type DirectoryRow } from '#lib/directory-columns';
  import DirectoryLinkIcons from '#lib/components/directories/DirectoryLinkIcons.svelte';
  import DirectoryCellEditor from '#lib/components/directories/DirectoryCellEditor.svelte';
  import type { PageProps } from './$types';

  const { data, form }: PageProps = $props();
  const dir = $derived(data.directory);
  const initial = untrack(() => dir);
  let title = $state(initial.title);
  let description = $state(initial.description);
  let updatedDate = $state(initial.updatedDate.toISOString().slice(0, 10));
  let sources = $state(structuredClone(initial.sources));
  let columns = $state(structuredClone(initial.columns));
  let icon = $state(initial.icon);
  let notes = $state(initial.notes);
  let showEntryDetails = $state(initial.showEntryDetails);
  let verifiedToggle = $state(Boolean(initial.verifiedBy));
  const verificationAction = $derived(verifiedToggle === Boolean(dir.verifiedBy) ? 'unchanged' : verifiedToggle ? 'verify' : 'remove');
  let tab = $state('records');
  let query = $state('');
  let savingRecord = $state(false);
  let recordError = $state('');
  let addRecordButton = $state<HTMLButtonElement>();
  let recordTrigger: HTMLButtonElement | undefined;
  let entry = $state<DirectoryRow>();
  let aliases = $state('');
  let entryName = $state<HTMLInputElement>();
  const rows = $derived(dir.records.map(toDirectoryRow));
  const populatedColumns = $derived(new Set(rows.flatMap((row) => Object.keys(row.values))));
  const filtered = $derived(rows.filter((row) => JSON.stringify(row).toLowerCase().includes(query.trim().toLowerCase())));
  const field = 'rounded-lg border border-border-strong bg-canvas-paper px-3 py-2 text-sm';
  const button = field + ' cursor-pointer hover:border-brand-crimson disabled:cursor-not-allowed disabled:opacity-50';
  const primary = 'inline-flex min-h-10 cursor-pointer items-center justify-center rounded-lg bg-brand-crimson-solid px-4 py-2 text-sm font-semibold text-white hover:bg-brand-crimson-hover disabled:opacity-50';
  const tabStyle = 'cursor-pointer border-b-2 border-transparent px-3 py-2 text-sm font-medium text-ink-secondary hover:text-ink-primary data-[state=active]:border-brand-crimson data-[state=active]:text-brand-crimson';
  const columnTypes: [DirectoryColumn['type'], string][] = [
    ['name', 'Entry name'], ['text', 'Text'], ['category-college', 'Category / College'], ['links', 'Links (icons)'], ['checkbox', 'Yes / No'],
  ];
  function move(index: number, delta: number) {
    const reordered = [...columns];
    const target = index + delta;
    [reordered[index], reordered[target]] = [reordered[target]!, reordered[index]!];
    columns = reordered;
  }
  function edit(row?: DirectoryRow, trigger?: HTMLButtonElement) {
    recordTrigger = trigger;
    recordError = '';
    tab = 'records';
    entry = row ? structuredClone($state.snapshot(row)) : { id: crypto.randomUUID(), name: '', subtitle: '', aliases: [], values: {} };
    aliases = entry.aliases.join(', ');
    void tick().then(() => entryName?.focus());
  }
  onMount(() => {
    const record = rows.find(({ id }) => id === page.url.searchParams.get('record'));
    if (record) edit(record);
  });
  const payload = $derived(entry ? {
    ...entry, aliases: aliases.split(',').map((item) => item.trim()).filter(Boolean),
    values: Object.fromEntries(Object.entries(entry.values).map(([key, cell]) => [key, Array.isArray(cell) ? cell.map((link) => {
      const raw = link.url.trim();
      const prefix = link.kind === 'email' ? 'mailto:' : link.kind === 'phone' ? 'tel:' : '';
      return { ...link, label: link.label.trim() || raw, url: prefix && !raw.includes(':') ? prefix + raw : raw };
    }) : cell])),
  } : {});
  const registerHeader = getContext<RegisterWorkspaceActions>(workspaceHeaderActions);
  $effect(() => {
    if (data.typedDocument || data.typedCalendar || data.typed) return;
    return registerHeader(directoryHeaderActions, undefined, { title: 'Edit Directory', backHref: '/admin/directories' });
  });
</script>

{#snippet directoryHeaderActions()}
  <div class="flex flex-wrap gap-2">
    <a href={`/directories/${dir.slug}`} target="_blank" rel="noopener noreferrer" class={button}>View public</a>
    <button type="button" class={primary} bind:this={addRecordButton} onclick={(event) => edit(undefined, event.currentTarget)}>Add record</button>
  </div>
{/snippet}

{#if data.typedDocument}
  <a href="/admin/directories/university-documents" class="mb-3 text-sm text-ink-secondary">← University Documents</a>
  <AdminDocumentEditor mode="edit" document={data.typedDocument} offices={data.offices} verifierName={data.verifierName} saveAction={'?/save&record=' + encodeURIComponent(data.typedDocument.slug)} verifyAction={'?/verifyToday&record=' + encodeURIComponent(data.typedDocument.slug)} errorMessage={form?.error} savedMessage={form?.savedDocument ? 'Document saved.' : null} />
{:else if data.typedCalendar}
  <a href="/admin/directories/academic-calendar-ay-2026-2027" class="mb-3 text-sm text-ink-secondary">← Academic Calendar (A.Y. 2026-2027)</a>
  <AdminCalendarEditor data={data.typedCalendar} {form} />
{:else if data.typed}
  <TypedDirectoryEditor directory={dir} record={data.typedRecord} saved={Boolean(form?.savedTyped)} error={form?.error} />
{:else}
<div class="directory-editor min-w-0 space-y-4">
  <h1 class="break-words font-heading text-2xl font-bold text-ink-primary">{dir.title}</h1>

  {#if form?.error && !entry}
    <p role="alert" class="rounded-lg border border-brand-crimson/30 bg-brand-crimson-wash px-4 py-2 text-sm text-brand-crimson">{form.error}</p>
  {/if}
  {#if form?.savedCollection || form?.savedColumns || form?.savedRecord || form?.deletedRecord}
    <p role="status" class="text-sm font-medium text-emerald-700 dark:text-emerald-300">Changes saved.</p>
  {/if}

  <Tabs.Root bind:value={tab}>
    <Tabs.List aria-label="Directory editor" class="mb-4 flex flex-wrap border-b border-border-subtle">
      <Tabs.Trigger value="records" class={tabStyle}>Records</Tabs.Trigger>
      <Tabs.Trigger value="settings" class={tabStyle}>Settings</Tabs.Trigger>
      <Tabs.Trigger value="columns" class={tabStyle}>Columns</Tabs.Trigger>
    </Tabs.List>

    <Tabs.Content value="records" class="min-w-0 space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <input aria-label="Search records" placeholder="Search records…" type="search" class={field + ' w-full sm:max-w-sm'} bind:value={query} />
        <p class="text-sm text-ink-secondary">{query.trim() ? `${filtered.length} of ` : ''}{rows.length} {rows.length === 1 ? 'record' : 'records'}</p>
      </div>
      <div class="overflow-x-auto rounded-xl border border-border-subtle bg-surface-card">
        <table class="w-full text-left text-sm">
          <thead class="bg-surface-subtle text-xs">
            <tr>{#each dir.columns as column (column.key)}<th class="p-3" scope="col">{column.label}</th>{/each}<th class="sticky right-0 w-px bg-surface-subtle p-3" scope="col"><span class="sr-only">Actions</span></th></tr>
          </thead>
          <tbody class="divide-y divide-border-subtle">
            {#each filtered as row (row.id)}
              <tr>
                {#each dir.columns as column (column.key)}
                  {@const cell = row.values[column.key]}
                  <td class="max-w-72 break-words p-3 align-top">
                    {#if column.type === 'name'}<span class="font-medium">{row.name}</span>
                    {:else if Array.isArray(cell)}<DirectoryLinkIcons links={cell} />
                    {:else}{cellText(cell) || '—'}{/if}
                  </td>
                {/each}
                <td class="sticky right-0 bg-surface-card p-3">
                  <div class="flex items-center justify-end gap-1">
                    <button type="button" class="cursor-pointer rounded-md px-3 py-2 text-sm font-medium text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary" aria-label={`Edit ${row.name}`} onclick={(event) => edit(row, event.currentTarget)}>Edit</button>
                    <DropdownMenu.Root>
                      <DropdownMenu.Trigger type="button" aria-label={`More actions for ${row.name}`} class="inline-flex size-9 cursor-pointer items-center justify-center rounded-md text-ink-secondary hover:bg-surface-subtle">
                        <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" class="size-4"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>
                      </DropdownMenu.Trigger>
                      <DropdownMenu.Portal>
                        <DropdownMenu.Content align="end" sideOffset={4} class="z-40 rounded-lg border border-border-subtle bg-surface-card p-1 shadow-lg">
                          <DropdownMenu.Item class="cursor-pointer rounded-md px-3 py-2 text-sm text-brand-crimson data-[highlighted]:bg-brand-crimson-wash" onclick={() => {
                            const deleteForm = document.getElementById(`delete-record-${row.id}`);
                            if (deleteForm instanceof HTMLFormElement) deleteForm.requestSubmit();
                          }}>Delete record</DropdownMenu.Item>
                        </DropdownMenu.Content>
                      </DropdownMenu.Portal>
                    </DropdownMenu.Root>
                    <form id={`delete-record-${row.id}`} method="POST" action="?/deleteRecord" use:enhance={({ cancel }) => { if (!window.confirm(`Delete “${row.name}”?`)) cancel(); }}>
                      <input type="hidden" name="recordId" value={row.id} />
                    </form>
                  </div>
                </td>
              </tr>
            {:else}<tr><td class="p-4" colspan={dir.columns.length + 1}>No records match.</td></tr>{/each}
          </tbody>
        </table>
      </div>
    </Tabs.Content>

    <Tabs.Content value="settings">
      <form method="POST" action="?/saveCollection" use:enhance={({ action }) => async ({ result, update }) => {
        await update({ reset: false });
        if (result.type === 'success' && action.search === '?/verifyToday') {
          updatedDate = dir.updatedDate.toISOString().slice(0, 10);
        }
      }} class="grid w-full gap-5 rounded-xl border border-border-subtle bg-surface-card p-4 sm:p-5">
        <input type="hidden" name="sourcesJson" value={JSON.stringify(sources.map(({ label, url }) => ({ label, ...(url?.trim() ? { url } : {}) })))} />
        <input type="hidden" name="verificationAction" value={verificationAction} />

        <div class="flex flex-wrap items-center justify-between gap-3">
          <h2 class="font-heading text-base font-bold text-ink-primary">Settings</h2>
          <button type="submit" class={primary}>Save settings</button>
        </div>

        <section aria-labelledby="directory-details-heading" class="grid gap-4 border-t border-border-subtle pt-5">
          <h3 id="directory-details-heading" class="font-heading font-semibold">Directory details</h3>
          <label class="grid gap-1 text-sm">Title
            <input name="title" type="text" bind:value={title} required class={field} />
          </label>
          <label class="grid gap-1 text-sm">Description
            <textarea name="description" rows="2" bind:value={description} required class={field}></textarea>
          </label>
          <label class="grid gap-1 text-sm">Directory notes (optional)
            <textarea name="notes" class={field} rows="3" maxlength="6000" bind:value={notes}></textarea>
            <span class="text-xs text-ink-secondary">Supports Markdown formatting, lists, and links.</span>
          </label>
          <fieldset class="grid gap-3">
            <legend class="mb-2 text-sm font-semibold">Display</legend>
            <div class="flex flex-wrap items-end gap-x-6 gap-y-3">
              <label class="grid min-w-0 gap-1 text-sm">Directory icon
                <select name="icon" class={field} bind:value={icon}>
                  {#each CATEGORY_ICONS as option}<option value={option}>{option}</option>{/each}
                </select>
              </label>
              <label class="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" name="showEntryDetails" bind:checked={showEntryDetails} /> Open entry details from the name</label>
            </div>
          </fieldset>
        </section>

        <section aria-labelledby="directory-sources-heading" class="space-y-3 border-t border-border-subtle pt-5">
          <h3 id="directory-sources-heading" class="font-heading font-semibold">Sources</h3>
          {#each sources as source, index (index)}
            <div class="grid items-end gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
              <label class="grid min-w-0 gap-1 text-sm">Source name
                <input required class={field + ' min-w-0'} bind:value={source.label} />
              </label>
              <label class="grid min-w-0 gap-1 text-sm">Source URL (optional)
                <input type="url" class={field + ' min-w-0'} bind:value={source.url} />
              </label>
              <button type="button" aria-label={source.label.trim() ? `Remove source ${source.label.trim()}` : `Remove source ${index + 1}`} onclick={() => (sources = sources.filter((_, i) => i !== index))} class="min-h-10 cursor-pointer justify-self-start px-2 text-sm text-brand-crimson hover:underline">Remove</button>
            </div>
          {/each}
          <button type="button" class={button} onclick={() => sources.push({ label: '', url: '' })}>Add source</button>
        </section>

        <section aria-labelledby="directory-review-heading" class="space-y-3 border-t border-border-subtle pt-5">
          <h3 id="directory-review-heading" class="font-heading font-semibold">Review</h3>
          <div class="flex flex-wrap items-end gap-3">
            <label class="grid gap-1 text-sm">Last updated
              <input name="updatedDate" type="date" bind:value={updatedDate} class={field} />
            </label>
            <div class="flex min-h-10 flex-wrap items-center gap-3">
              <span class="rounded bg-surface-subtle px-2 py-0.5 text-xs font-semibold">{data.freshness.score}% fresh</span>
              <button type="submit" formaction="?/verifyToday" formnovalidate class={button}>Confirm updated today</button>
            </div>
          </div>
          {#if data.verifierName}
            <label class="inline-flex cursor-pointer items-center gap-2 text-sm text-ink-secondary">
              <input type="checkbox" bind:checked={verifiedToggle} class="h-4 w-4 accent-brand-crimson" />
              <span>Show <strong class="text-ink-primary">Verified by {data.verifierName}</strong> on directory</span>
            </label>
          {/if}
        </section>
      </form>
    </Tabs.Content>

    <Tabs.Content value="columns">
      <form method="POST" action="?/saveColumns" use:enhance={() => async ({ update }) => update({ reset: false })} class="w-full space-y-4 rounded-xl border border-border-subtle bg-surface-card p-4 sm:p-5">
        <input type="hidden" name="columns" value={JSON.stringify(columns)} />
        <div class="flex flex-wrap items-center justify-between gap-3">
          <h2 class="font-heading font-bold">Columns</h2>
          <div class="flex flex-wrap gap-2">
            <button type="button" class={button} disabled={columns.length >= 30} onclick={() => columns.push({ key: 'column-' + crypto.randomUUID(), label: '', type: 'text', filter: false })}>Add column</button>
            <button type="submit" class={primary}>Save columns</button>
          </div>
        </div>
        <fieldset>
          <legend class="sr-only">Columns</legend>
          <div class="divide-y divide-border-subtle rounded-lg border border-border-subtle">
            {#each columns as column, index (column.key)}
              <div class="grid items-start gap-3 p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto_auto]">
                <label class="grid min-w-0 gap-1 text-xs font-medium text-ink-secondary">Label
                  <input aria-label="Column label" class={field + ' w-full text-ink-primary'} required maxlength="80" bind:value={column.label} />
                </label>
                {#if column.type === 'name' || populatedColumns.has(column.key)}
                  <div class="space-y-1 text-xs text-ink-secondary">
                    <p class="font-medium">Type</p>
                    <p class="text-sm font-medium text-ink-primary">{columnTypes.find(([type]) => type === column.type)?.[1]}</p>
                    <p>{column.type === 'name' ? 'Required name column' : 'Type locked because records have saved values.'}</p>
                  </div>
                {:else}
                  <label class="grid min-w-0 gap-1 text-xs font-medium text-ink-secondary">Type
                    <select aria-label="Column type" class={field + ' w-full text-ink-primary'} bind:value={column.type}>
                      {#each columnTypes as [type, label]}{#if type !== 'name'}<option value={type}>{label}</option>{/if}{/each}
                    </select>
                  </label>
                {/if}
                <div class="grid gap-1 text-xs text-ink-secondary">
                  <span class="font-medium">Public filter</span>
                  {#if column.type !== 'name' && column.type !== 'links'}
                    <label class="flex min-h-9 items-center gap-2"><input type="checkbox" bind:checked={column.filter} /> Show filter</label>
                  {:else}
                    <span>Unavailable</span>
                  {/if}
                </div>
                <div class="grid gap-1 text-xs text-ink-secondary">
                  <span class="font-medium">Order</span>
                  <div class="flex flex-wrap gap-1.5">
                    <button type="button" class={button} aria-label={`Move ${column.label} up`} disabled={index === 0} onclick={() => move(index, -1)}>↑</button>
                    <button type="button" class={button} aria-label={`Move ${column.label} down`} disabled={index === columns.length - 1} onclick={() => move(index, 1)}>↓</button>
                    {#if column.type !== 'name'}
                      <button type="button" class="cursor-pointer px-2 text-xs text-brand-crimson hover:underline" aria-label={`Remove ${column.label} column`} onclick={() => (columns = columns.filter((_, i) => i !== index))}>Remove</button>
                    {/if}
                  </div>
                </div>
              </div>
            {/each}
          </div>
        </fieldset>
      </form>
    </Tabs.Content>
  </Tabs.Root>
</div>

<Dialog.Root open={Boolean(entry)} onOpenChange={(open) => { if (!open && !savingRecord) entry = undefined; }}>
  <Dialog.Portal>
    <Dialog.Overlay class="fixed inset-0 z-50 bg-black/50" />
    <Dialog.Content aria-describedby={undefined} class="record-panel fixed inset-y-0 left-0 z-50 flex w-dvw flex-col bg-surface-card text-ink-primary shadow-xl sm:right-0 sm:left-auto sm:w-full sm:max-w-xl sm:border-l sm:border-border-subtle"
      onOpenAutoFocus={(event) => { event.preventDefault(); entryName?.focus(); }}
      onCloseAutoFocus={(event) => {
        event.preventDefault();
        (recordTrigger?.isConnected ? recordTrigger : addRecordButton)?.focus({ preventScroll: true });
      }}>
      {#if entry}
        <form method="POST" action="?/saveRecord" class="flex min-h-0 flex-1 flex-col"
          use:enhance={() => {
            savingRecord = true;
            recordError = '';
            return async ({ result, update }) => {
              await update({ reset: false });
              savingRecord = false;
              if (result.type === 'success') entry = undefined;
              else if (result.type === 'failure') recordError = String(result.data?.error ?? 'Could not save this record.');
            };
          }}>
          <input type="hidden" name="recordJson" value={JSON.stringify(payload)} />
          <div class="shrink-0 border-b border-border-subtle px-5 py-4">
            <Dialog.Title class="font-heading text-lg font-bold">{rows.some(({ id }) => id === entry?.id) ? 'Edit record' : 'New record'}</Dialog.Title>
          </div>
          <div class="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4">
            {#if recordError}<p role="alert" class="rounded-lg bg-brand-crimson-wash p-3 text-sm text-brand-crimson">{recordError}</p>{/if}
            <label class="grid gap-1 text-sm">{dir.columns.find(({ type }) => type === 'name')?.label ?? 'Name'}<input required class={field} bind:value={entry.name} bind:this={entryName} /></label>
            <div class="grid gap-3 sm:grid-cols-2">
              <label class="grid gap-1 text-sm">Subtitle or acronym<input class={field + ' min-w-0'} bind:value={entry.subtitle} /></label>
              <label class="grid gap-1 text-sm">Search aliases<input class={field + ' min-w-0'} bind:value={aliases} /></label>
            </div>
            {#each dir.columns.filter(({ type }) => type !== 'name') as column (column.key)}
              <DirectoryCellEditor {column} bind:value={entry.values[column.key]} />
            {/each}
          </div>
          <div class="flex shrink-0 flex-wrap justify-end gap-2 border-t border-border-subtle px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <Dialog.Close type="button" class={button} disabled={savingRecord}>Cancel</Dialog.Close>
            <button type="submit" class={primary} disabled={savingRecord}>{savingRecord ? 'Saving…' : 'Save record'}</button>
          </div>
        </form>
        {#if rows.some((row) => row.id === entry?.id)}<div class="max-h-56 shrink-0 overflow-y-auto px-5 pb-4"><DirectoryRelationships entityId={'record:' + dir.slug + ':' + entry.id} /></div>{/if}
      {/if}
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>

{/if}

<style>
  :global(html:has(.directory-editor)) { scrollbar-gutter: stable; }

  @media (prefers-reduced-motion: no-preference) {
    :global(.record-panel[data-state='open']) { animation: record-panel-enter 180ms ease-out; }
  }
  @keyframes record-panel-enter {
    from { transform: translateX(100%); }
    to { transform: translateX(0); }
  }
</style>
