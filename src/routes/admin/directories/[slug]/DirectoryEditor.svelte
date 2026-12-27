<script lang="ts">
  import { useUnsavedChangesGuard } from '#lib/unsaved-changes.svelte';
  import { enhance } from '$app/forms';
  import { page } from '$app/state';
  import { getContext, onMount, tick, untrack } from 'svelte';
  import { workspaceHeaderActions, type RegisterWorkspaceActions } from '#lib/components/admin/workspace-header';
  import { Button, Dialog, DropdownMenu, Popover, Switch, Tabs } from 'bits-ui';
  import { CATEGORY_ICONS, CATEGORY_ICON_PATHS, formatCategoryTitle } from '../../../../data/categories';
  import { cellText, toDirectoryRow, type DirectoryRow } from '#lib/directory-columns';
  import DirectoryLinkIcons from '#lib/components/directories/DirectoryLinkIcons.svelte';
  import DirectoryColumnsEditor from '#lib/components/directories/DirectoryColumnsEditor.svelte';
  import DirectoryCellEditor from '#lib/components/directories/DirectoryCellEditor.svelte';
  import type { PageProps } from './$types';

  const { data, form }: Pick<PageProps, 'data' | 'form'> = $props();
  const dir = $derived(data.directory);
  const initial = untrack(() => dir);
  const creating = untrack(() => data.creating);
  let customSlug = $state<string>();
  let creatingDirectory = $state(false);
  let title = $state(initial.title);
  const slug = $derived(customSlug ?? title.toLowerCase().normalize('NFKD')
    .replace(/[^\w\s-]/g, '').trim().replace(/[\s_-]+/g, '-').replace(/^-+|-+$/g, ''));
  let description = $state(initial.description);
  let updatedDate = $state(initial.updatedDate.toISOString().slice(0, 10));
  let sources = $state(structuredClone(initial.sources));
  let columns = $state(structuredClone(initial.columns));
  let icon = $state(initial.icon);
  let iconPickerOpen = $state(false);
  const selectedIcon = $derived(CATEGORY_ICONS.find((option) => option === icon) ?? 'document');
  let notes = $state(initial.notes);
  let showEntryDetails = $state(initial.showEntryDetails);
  let tab = $state(creating ? 'settings' : 'records');
  let query = $state('');
  let sortCol = $state<string | null>(null);
  let sortDir = $state<'asc' | 'desc'>('asc');
  function toggleSort(key: string) {
    if (sortCol === key) {
      sortDir = sortDir === 'asc' ? 'desc' : 'asc';
    } else {
      sortCol = key;
      sortDir = 'asc';
    }
  }
  let savingRecord = $state(false);
  useUnsavedChangesGuard(() => Boolean(entry) && !savingRecord);
  useUnsavedChangesGuard(() => creating && (
    title !== initial.title || description !== initial.description || customSlug !== undefined ||
    notes !== initial.notes || icon !== initial.icon || showEntryDetails !== initial.showEntryDetails ||
    sources.length > 0 || updatedDate !== initial.updatedDate.toISOString().slice(0, 10) ||
    JSON.stringify(columns) !== JSON.stringify(initial.columns)
  ), { isBypassed: () => creatingDirectory });
  let recordError = $state('');
  let addRecordButton = $state<HTMLElement | null>(null);
  let recordTrigger: HTMLButtonElement | undefined;
  let entry = $state<DirectoryRow>();
  let aliases = $state('');
  let entryName = $state<HTMLInputElement>();
  const rows = $derived(dir.records.map(toDirectoryRow));
  const filtered = $derived(rows.filter((row) => JSON.stringify(row).toLowerCase().includes(query.trim().toLowerCase())));
  const field = 'rounded-lg border border-border-strong bg-canvas-paper px-3 py-2 text-sm';
  const button = field + ' cursor-pointer hover:border-brand-crimson disabled:cursor-not-allowed disabled:opacity-50';
  const primary = 'inline-flex min-h-10 cursor-pointer items-center justify-center rounded-lg bg-brand-crimson-solid px-4 py-2 text-sm font-semibold text-white hover:bg-brand-crimson-hover disabled:opacity-50';
  const tabStyle = 'cursor-pointer border-b-2 border-transparent px-3 py-2 text-sm font-medium text-ink-secondary hover:text-ink-primary data-[state=active]:border-brand-crimson data-[state=active]:text-brand-crimson';
  const settingsCard = 'min-w-0 rounded-xl border border-border-subtle bg-surface-card p-4 sm:p-6';
  const settingsField = field + ' min-w-0 w-full text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-crimson';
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
    return registerHeader(creating ? undefined : directoryHeaderActions, undefined, { title: creating ? 'New Directory' : 'Edit Directory', backHref: '/admin/directories' });
  });
</script>

{#snippet settingsIcon(path: string)}
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="size-5 shrink-0">
    <path d={path} />
  </svg>
{/snippet}

{#snippet settingsHeading(id: string, title: string, path: string)}
  <h3 {id} class="flex items-center gap-2.5 font-heading font-semibold text-ink-primary">
    <span class="flex size-9 items-center justify-center rounded-lg bg-brand-crimson-wash text-brand-crimson">
      {@render settingsIcon(path)}
    </span>
    {title}
  </h3>
{/snippet}

{#snippet directoryHeaderActions()}
  <div class="flex flex-wrap gap-2">
    <a href={`/directories/${dir.slug}`} target="_blank" rel="noopener noreferrer" class={button}>View public</a>
    <Button.Root type="button" class={primary} bind:ref={addRecordButton} onclick={(event) => edit(undefined, event.currentTarget)}>Add record</Button.Root>
  </div>
{/snippet}

<div class="directory-editor min-w-0 space-y-4">
  {#if !creating}
    <h1 class="break-words font-heading text-2xl font-bold text-ink-primary">{dir.title}</h1>
  {/if}

  {#if form?.error && !entry}
    <p role="alert" class="rounded-lg border border-brand-crimson/30 bg-brand-crimson-wash px-4 py-2 text-sm text-brand-crimson">{form.error}</p>
  {/if}
  {#if form?.savedCollection || form?.savedColumns || form?.savedRecord || form?.deletedRecord}
    <p role="status" class="text-sm font-medium text-emerald-700 dark:text-emerald-300">Changes saved.</p>
  {/if}

  <Tabs.Root bind:value={tab}>
    <Tabs.List aria-label="Directory editor" class="mb-4 flex flex-wrap border-b border-border-subtle">
      {#if !creating}<Tabs.Trigger value="records" class={tabStyle}>Records</Tabs.Trigger>{/if}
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
            <tr>{#each dir.columns as column (column.key)}<th class="p-3" scope="col" aria-sort={sortCol === column.key ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}><Button.Root type="button" onclick={() => toggleSort(column.key)} class="inline-flex cursor-pointer items-center gap-1 rounded-sm font-semibold text-ink-secondary hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-crimson"><span>{column.label}</span>{#if sortCol === column.key}<span aria-hidden="true" class="text-brand-crimson">{sortDir === 'asc' ? '↑' : '↓'}</span>{/if}</Button.Root></th>{/each}<th class="sticky right-0 w-px bg-surface-subtle p-3" scope="col"><span class="sr-only">Actions</span></th></tr>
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
                    <Button.Root type="button" class="cursor-pointer rounded-md px-3 py-2 text-sm font-medium text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary" aria-label={`Edit ${row.name}`} onclick={(event) => edit(row, event.currentTarget)}>Edit</Button.Root>
                    <DropdownMenu.Root>
                      <DropdownMenu.Trigger type="button" aria-label={`More actions for ${row.name}`} class="inline-flex size-9 cursor-pointer items-center justify-center rounded-md text-ink-secondary hover:bg-surface-subtle">
                        <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" class="size-4"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>
                      </DropdownMenu.Trigger>
                      <DropdownMenu.Portal>
                        <DropdownMenu.Content align="end" sideOffset={4} class="geary-popover z-40 rounded-lg border border-border-subtle bg-surface-card p-1 shadow-lg">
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

    <Tabs.Content value="settings" class="min-w-0">
      <form method="POST" action={creating ? '?/create' : '?/saveCollection'} use:enhance={() => {
        creatingDirectory = creating;
        return async ({ update }) => {
          try { await update({ reset: false, navigate: false }); }
          finally { creatingDirectory = false; }
        };
      }}
        class="grid w-full min-w-0 gap-5">
        <input type="hidden" name="sourcesJson" value={JSON.stringify(sources.filter(({ label, url }) => label.trim() || url?.trim()).map(({ label, url }) => ({ label, ...(url?.trim() ? { url } : {}) })))} />
        <input type="hidden" name="icon" value={icon} />
        {#if creating}<input type="hidden" name="columns" value={JSON.stringify(columns)} />{/if}

        <div class="flex items-center justify-between gap-3">
          <h2 class="font-heading text-base font-bold text-ink-primary">Settings</h2>
          <Button.Root type="submit" disabled={creatingDirectory} class={primary}>{creating ? 'Create directory' : 'Save settings'}</Button.Root>
        </div>

        <div class="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
          <section aria-labelledby="directory-details-heading" class={settingsCard + ' grid gap-5'}>
            {@render settingsHeading('directory-details-heading', 'Directory details', 'M4 4h16v16H4zM4 9h16M9 9v11')}
            <label class="grid gap-2 text-sm font-medium">Title
              <input name="title" type="text" bind:value={title} required class={settingsField + ' h-11 font-normal'} />
            </label>
            {#if creating}
              <label class="grid gap-2 text-sm font-medium">URL slug
                <input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" value={slug}
                  oninput={(event) => (customSlug = event.currentTarget.value)} class={settingsField + ' h-11 font-normal'} />
              </label>
            {/if}
            <label class="grid gap-2 text-sm font-medium">Description
              <textarea name="description" rows="3" bind:value={description} required class={settingsField + ' resize-y font-normal'}></textarea>
            </label>
            <div class="grid gap-2">
              <div class="flex items-center gap-1.5">
                <label for="directory-notes" class="text-sm font-medium">Directory notes <span class="font-normal text-ink-secondary">(optional)</span></label>
                <Popover.Root>
                  <Popover.Trigger type="button" aria-label="Markdown help" class="flex size-8 cursor-pointer items-center justify-center rounded-full text-ink-secondary hover:bg-surface-subtle hover:text-brand-crimson">
                    {@render settingsIcon('M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2M12 17h.01')}
                  </Popover.Trigger>
                  <Popover.Portal>
                    <Popover.Content sideOffset={6} class="geary-popover z-50 grid w-64 max-w-[calc(100vw-2rem)] gap-2 rounded-xl border border-border-subtle bg-surface-card p-4 text-sm text-ink-secondary shadow-lg">
                      <strong class="text-ink-primary">Markdown formatting</strong>
                      <code>**Bold** · *Italic*</code>
                      <code>- List item</code>
                      <code>[Link text](https://…)</code>
                    </Popover.Content>
                  </Popover.Portal>
                </Popover.Root>
              </div>
              <textarea id="directory-notes" name="notes" class={settingsField + ' resize-y'} rows="6" maxlength="6000" bind:value={notes}></textarea>
            </div>
          </section>

          <div class="grid min-w-0 gap-5 lg:grid-rows-2">
            <section aria-labelledby="directory-display-heading" class={settingsCard + ' grid content-start gap-5'}>
              {@render settingsHeading('directory-display-heading', 'Display', 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0')}
              <div class="grid gap-2">
                <span class="text-sm font-medium">Directory icon</span>
                <Popover.Root bind:open={iconPickerOpen}>
                  <Popover.Trigger type="button" aria-label={'Directory icon: ' + formatCategoryTitle(icon)}
                    class={settingsField + ' flex min-h-11 cursor-pointer items-center gap-2 hover:border-brand-crimson'}>
                    <span class="text-brand-crimson">{@render settingsIcon(CATEGORY_ICON_PATHS[selectedIcon])}</span>
                    <span class="min-w-0 flex-1 truncate text-left">{formatCategoryTitle(icon)}</span>
                    {@render settingsIcon('m6 9 6 6 6-6')}
                  </Popover.Trigger>
                  <Popover.Portal>
                    <Popover.Content align="start" sideOffset={6} aria-label="Choose directory icon"
                      class="geary-popover z-50 grid w-64 max-w-[calc(100vw-2rem)] grid-cols-5 gap-1 rounded-xl border border-border-subtle bg-surface-card p-2 shadow-lg">
                      {#each CATEGORY_ICONS as option (option)}
                        <Button.Root type="button" aria-label={formatCategoryTitle(option)} title={formatCategoryTitle(option)}
                          aria-pressed={icon === option} onclick={() => { icon = option; iconPickerOpen = false; }}
                          class="relative flex aspect-square cursor-pointer items-center justify-center rounded-lg border border-transparent text-ink-secondary hover:bg-surface-subtle aria-pressed:border-brand-crimson aria-pressed:bg-brand-crimson-wash aria-pressed:text-brand-crimson">
                          {@render settingsIcon(CATEGORY_ICON_PATHS[option])}
                          {#if icon === option}
                            <svg aria-hidden="true" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2" class="absolute top-0.5 right-0.5 size-3"><path d="m2 6 3 3 5-6" /></svg>
                          {/if}
                        </Button.Root>
                      {/each}
                    </Popover.Content>
                  </Popover.Portal>
                </Popover.Root>
              </div>
              <div class="flex items-center justify-between gap-3 border-t border-border-subtle pt-4">
                <label for="entry-details" class="cursor-pointer text-sm font-medium">Open entry details from the name</label>
                <Switch.Root id="entry-details" name="showEntryDetails" bind:checked={showEntryDetails}
                  class="flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full bg-ink-muted p-1 transition-colors data-[state=checked]:bg-brand-crimson-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-crimson">
                  <Switch.Thumb class="size-4 rounded-full bg-white transition-transform data-[state=checked]:translate-x-5" />
                </Switch.Root>
              </div>
            </section>

            <section aria-labelledby="directory-review-heading" class={settingsCard + ' grid content-start gap-4'}>
              {@render settingsHeading('directory-review-heading', 'Last updated', 'M4 5h16v16H4zM8 3v4M16 3v4M4 10h16M8 14h.01M12 14h.01M16 14h.01')}
              <input name="updatedDate" type="date" aria-label="Last updated" bind:value={updatedDate} class={settingsField + ' h-11'} />
            </section>
          </div>
        </div>

        <section aria-labelledby="directory-sources-heading" class={settingsCard + ' grid gap-4'}>
          <div class="flex flex-wrap items-center justify-between gap-3">
            {@render settingsHeading('directory-sources-heading', 'Sources', 'M10 13a5 5 0 0 0 7 0l4-4a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-4 4a5 5 0 0 0 7 7l2-2')}
            <Button.Root type="button" class={button + ' inline-flex min-h-10 items-center gap-1.5'} onclick={() => sources.push({ label: '', url: '' })}>
              {@render settingsIcon('M12 5v14M5 12h14')} Add source
            </Button.Root>
          </div>
          {#each sources as source, index (index)}
            <div class="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-end gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto]">
              <label class="grid min-w-0 gap-2 text-sm font-medium">
                <span class:sm:sr-only={index > 0}>Source name</span>
                <input class={settingsField + ' h-11 font-normal'} bind:value={source.label} />
              </label>
              <label class="col-span-2 row-start-2 grid min-w-0 gap-2 text-sm font-medium sm:col-span-1 sm:row-start-auto">
                <span class:sm:sr-only={index > 0}>Source URL <span class="font-normal text-ink-secondary">(optional)</span></span>
                <input type="url" class={settingsField + ' h-11 font-normal'} bind:value={source.url} />
              </label>
              <Button.Root type="button" title="Remove source" aria-label={source.label.trim() ? `Remove source ${source.label.trim()}` : `Remove source ${index + 1}`}
                onclick={() => (sources = sources.filter((_, i) => i !== index))}
                class="col-start-2 row-start-1 flex size-11 cursor-pointer items-center justify-center rounded-lg text-ink-secondary hover:bg-brand-crimson-wash hover:text-brand-crimson sm:col-start-auto sm:row-start-auto">
                {@render settingsIcon('M6 6l12 12M18 6 6 18')}
              </Button.Root>
            </div>
          {/each}
        </section>
      </form>
    </Tabs.Content>

    <Tabs.Content value="columns" class="min-w-0">
      <DirectoryColumnsEditor bind:columns {rows} onDone={creating ? () => (tab = 'settings') : undefined} />
    </Tabs.Content>
  </Tabs.Root>
</div>

<Dialog.Root open={Boolean(entry)} onOpenChange={(open) => { if (!open && !savingRecord) entry = undefined; }}>
  <Dialog.Portal>
    <Dialog.Overlay class="geary-backdrop fixed inset-0 z-50 bg-black/50" />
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
              try {
                await update({ reset: false, navigate: false });
                if (result.type === 'success') entry = undefined;
                else if (result.type === 'failure') recordError = String(result.data?.error ?? 'Could not save this record.');
              } finally {
                savingRecord = false;
              }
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
            <Button.Root type="submit" class={primary} disabled={savingRecord}>{savingRecord ? 'Saving…' : 'Save record'}</Button.Root>
          </div>
        </form>
      {/if}
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>


<style>
  :global(html:has(.directory-editor)) { scrollbar-gutter: stable; }

  @media (prefers-reduced-motion: no-preference) {
    :global(.record-panel[data-state='open']) { animation: record-panel-enter 180ms ease-out; }
    :global(.record-panel[data-state='closed']) { animation: record-panel-enter 140ms ease-in reverse; }
  }
  @keyframes record-panel-enter {
    from { transform: translateX(100%); }
    to { transform: translateX(0); }
  }
</style>
