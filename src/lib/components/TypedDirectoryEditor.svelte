<script lang="ts">
  import DirectoryRelationships from './DirectoryRelationships.svelte';
  import { enhance } from '$app/forms';
  import type { DirectoryWithLayout } from '#lib/server/repositories/directories';
  import type { LocationEditRecord } from '#lib/server/directories/location-editor';
  import { structuredCollection } from '#lib/directory-collections';
  const { directory, record, saved, error }: { directory: DirectoryWithLayout; record?: LocationEditRecord; saved?: boolean; error?: string } = $props();
  const definition = $derived(structuredCollection(directory.slug)!);
  let query = $state('');
  const rows = $derived(directory.records.filter((row) => row.name.toLowerCase().includes(query.toLowerCase())));
  const field = 'w-full min-w-0 rounded-lg border border-border-strong bg-canvas-paper px-3 py-2 text-sm';
</script>

<div class="w-full min-w-0 space-y-4">
  <header class="flex flex-wrap justify-between gap-3">
    <div>
      <a href="/admin/directories" class="text-sm text-ink-secondary">← Directories</a>
      <div class="flex flex-wrap items-center gap-2">
        <h1 class="font-heading text-xl font-bold">{directory.title}</h1>
        <span title="Essential system directory — cannot be deleted" class="inline-flex rounded bg-surface-subtle px-2 py-0.5 text-xs font-medium text-ink-secondary">
          Essential
        </span>
      </div>
    </div>
    <a href={definition.editor} class="rounded-lg border border-border-subtle px-3 py-2 text-sm font-semibold">Open specialized editor</a>
  </header>
  {#if saved}<p role="status" class="text-sm text-ink-secondary">Record saved.</p>{/if}
  {#if error}<p role="alert" class="text-sm text-brand-crimson">{error}</p>{/if}
  {#if record}
    <form method="POST" action={`?/saveTypedRecord&record=${encodeURIComponent(record.id)}`} use:enhance={() => async ({ update }) => update({ reset: false })} class="space-y-3 rounded-xl border border-border-subtle bg-surface-card p-4">
      <h2 class="font-heading text-lg font-semibold">{record.name}</h2>
      <input type="hidden" name="recordId" value={record.id} />
      {#each record.fields as item (record.id + item.key)}
        <label class="grid gap-1 text-sm">{item.label}
          {#if item.type === 'checkbox'}
            <input type="checkbox" name={item.key} checked={item.value === true} />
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
      <div class="flex gap-3">
        <button type="submit" class="rounded-lg bg-brand-crimson-solid px-4 py-2 text-sm font-semibold text-white">Save record</button>
        <a href={'/admin/directories/' + directory.slug} class="px-3 py-2 text-sm">Close record</a>
      </div>
    </form>
    <DirectoryRelationships entityId={directory.recordIdentities?.[record.id] ?? ''} />
  {/if}
  <input class={field + ' sm:max-w-sm'} aria-label="Search records" placeholder="Search records…" type="search" bind:value={query} />
  <ul class="divide-y divide-border-subtle rounded-xl border border-border-subtle bg-surface-card">
    {#each rows as row (row.id)}
      <li class="flex items-center justify-between gap-3 p-3">
        <span class="min-w-0 break-words text-sm font-medium">{row.name}</span>
        <a class="shrink-0 rounded-lg px-3 py-2 text-sm font-semibold text-brand-crimson"
          href={'?record=' + encodeURIComponent(row.id) + (directory.slug === 'academic-calendar-events' ? '&event=' + encodeURIComponent(row.id) : '')}>Edit</a>
      </li>
    {/each}
  </ul>
</div>
