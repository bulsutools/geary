<script lang="ts">
  import AdminSelect from '#lib/components/admin/AdminSelect.svelte';
  import { tick } from 'svelte';
  import { slide } from 'svelte/transition';
  import { enhance } from '$app/forms';
  import { Button, DropdownMenu, Switch } from 'bits-ui';
  import type { DirectoryColumn, DirectoryRow } from '#lib/directory-columns';
  import { primaryAction, secondaryAction } from '#lib/components/admin/management-styles';

  let { columns = $bindable(), rows, onDone }: {
    columns: DirectoryColumn[];
    rows: DirectoryRow[];
    onDone?: () => void;
  } = $props();

  const editableTypes = {
    text: 'Text',
    'category-college': 'Category / College',
    links: 'Links (icons)',
    checkbox: 'Yes / No',
  };
  const types = { name: 'Entry name', ...editableTypes };
  const recordCounts = $derived.by(() => {
    const counts = new Map<string, number>();
    for (const row of rows) {
      for (const key of Object.keys(row.values)) counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
  });
  const field = 'h-11 w-full min-w-0 rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm font-normal text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-crimson';
  const menuItem = 'cursor-pointer rounded-md px-3 py-2 text-sm data-highlighted:bg-surface-subtle data-disabled:cursor-default data-disabled:opacity-40';
  let expanded = $state<string>();
  let motionDuration = $state(0);
  $effect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => { motionDuration = preference.matches ? 0 : 180; };
    update();
    preference.addEventListener('change', update);
    return () => preference.removeEventListener('change', update);
  });
  let labelInput = $state<HTMLInputElement>();
  let list: HTMLOListElement;
  let drag = $state<{
    from: number;
    to: number;
    pointer: number;
    startX: number;
    startY: number;
    x: number;
    y: number;
    distance: number;
    centers: number[];
  }>();
  let announcement = $state('');

  async function openEditor(key: string) {
    expanded = key;
    await tick();
    labelInput?.focus();
    labelInput?.scrollIntoView({ block: 'nearest' });
  }

  function addColumn() {
    const key = 'column-' + crypto.randomUUID();
    columns.push({ key, label: '', type: 'text', filter: false });
    void openEditor(key);
  }

  async function move(from: number, to: number) {
    if (from === to || to < 0 || to >= columns.length) return;
    const next = [...columns];
    const [column] = next.splice(from, 1);
    next.splice(to, 0, column!);
    columns = next;
    announcement = `${column!.label || 'New column'} moved to position ${to + 1} of ${columns.length}.`;
    await tick();
    list.children[to]?.scrollIntoView({ block: 'nearest' });
  }

  function startDrag(event: PointerEvent, index: number) {
    if (event.button !== 0 || !event.isPrimary) return;
    if (!(event.currentTarget instanceof HTMLButtonElement)) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const items = Array.from(list.children) as HTMLElement[];
    const row = items[index]!;
    const gap = parseFloat(getComputedStyle(list).rowGap);
    drag = {
      from: index, to: index, pointer: event.pointerId,
      startX: event.clientX,
      startY: event.clientY - list.getBoundingClientRect().top,
      x: 0, y: 0,
      distance: row.offsetHeight + gap,
      centers: items.map((item) => item.offsetTop + item.offsetHeight / 2),
    };
  }

  function updateDrag(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.pointer) return;
    const y = event.clientY;
    if (y < 64) window.scrollBy(0, -12);
    if (y > window.innerHeight - 40) window.scrollBy(0, 12);
    const localY = y - list.getBoundingClientRect().top;
    drag.x = event.clientX - drag.startX;
    drag.y = localY - drag.startY;
    const target = drag.centers.findIndex((center) => localY < center);
    const insertion = target < 0 ? columns.length : target;
    drag.to = insertion > drag.from ? insertion - 1 : insertion;
  }

  function rowOffset(index: number) {
    if (!drag) return;
    if (index === drag.from) return `translate3d(${drag.x}px, ${drag.y}px, 0)`;
    if (index > drag.from && index <= drag.to) return `translateY(-${drag.distance}px)`;
    if (index < drag.from && index >= drag.to) return `translateY(${drag.distance}px)`;
  }

  function endDrag(event: PointerEvent) {
    if (!drag || drag.pointer !== event.pointerId) return;
    updateDrag(event);
    void move(drag.from, drag.to);
    drag = undefined;
  }

  function removeColumn(column: DirectoryColumn, count: number) {
    if (column.type === 'name') return;
    if (count && !window.confirm(`Remove “${column.label}”? This column contains saved values in ${count} ${count === 1 ? 'record' : 'records'}.`)) return;
    columns = columns.filter((item) => item.key !== column.key);
    if (expanded === column.key) expanded = undefined;
  }

  function validate(event: SubmitEvent) {
    const empty = columns.find((column) => !column.label.trim());
    if (empty) {
      event.preventDefault();
      void openEditor(empty.key);
    } else if (onDone) {
      event.preventDefault();
      onDone();
    }
  }
</script>

{#snippet icon(path: string)}
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="size-5 shrink-0">
    <path d={path} />
  </svg>
{/snippet}

<form method="POST" action="?/saveColumns" onsubmit={validate} use:enhance={() => async ({ update }) => update({ reset: false })}
  class="grid w-full min-w-0 gap-5">
  <input type="hidden" name="columns" value={JSON.stringify(columns)} />
  <div class="flex flex-wrap items-center justify-between gap-3">
    <h2 class="font-heading text-base font-bold text-ink-primary">Columns</h2>
    <div class="flex flex-wrap gap-2">
      <Button.Root type="button" class={secondaryAction + ' gap-1.5'} disabled={columns.length >= 30} onclick={addColumn}>
        {@render icon('M12 5v14M5 12h14')} Add column
      </Button.Root>
      <Button.Root type="submit" class={primaryAction}>{onDone ? 'Back to settings' : 'Save columns'}</Button.Root>
    </div>
  </div>
  <span aria-live="polite" class="sr-only">{announcement}</span>
  <fieldset class="min-w-0">
    <legend class="sr-only">Columns</legend>
    <ol bind:this={list} class="relative grid gap-3">
      {#each columns as column, index (column.key)}
        {@const count = recordCounts.get(column.key) ?? 0}
        {@const locked = column.type === 'name' || count > 0}
        {@const canFilter = column.type !== 'name' && column.type !== 'links'}
        {@const label = column.label.trim() || 'New column'}
        {@const open = expanded === column.key}
        <li class="relative min-w-0 rounded-xl border bg-surface-card"
          class:border-brand-crimson={open || drag?.from === index}
          class:border-border-subtle={!open && drag?.from !== index}
          class:z-20={drag?.from === index} class:shadow-lg={drag?.from === index}
          class:shifting={drag && drag.from !== index}
          style:transform={rowOffset(index)}>
          <div class="flex min-w-0 items-center gap-1 px-2 sm:gap-2 sm:px-3">
            <button type="button" aria-label={`Reorder ${label}`} title="Drag to reorder" disabled={columns.length === 1}
              class="flex size-11 shrink-0 touch-none cursor-grab items-center justify-center rounded-lg text-ink-muted hover:bg-surface-subtle active:cursor-grabbing disabled:cursor-default disabled:opacity-40"
              onpointerdown={(event) => startDrag(event, index)} onpointermove={updateDrag} onpointerup={endDrag}
              onlostpointercapture={() => (drag = undefined)}
              onkeydown={(event) => {
                if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
                event.preventDefault();
                void move(index, index + (event.key === 'ArrowUp' ? -1 : 1));
              }}>
              {@render icon('M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01')}
            </button>
            <Button.Root type="button" aria-expanded={open} aria-label={`Edit ${label} column`}
              onclick={() => (expanded = open ? undefined : column.key)}
              class="grid min-w-0 flex-1 cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 py-4 text-left sm:grid-cols-[minmax(0,2fr)_minmax(0,1.5fr)_minmax(0,1fr)_auto] sm:gap-4 sm:py-5">
              <span class="break-words text-sm font-semibold text-ink-primary">{label}</span>
              <span class="row-start-2 flex items-center gap-1.5 text-sm text-ink-secondary sm:row-start-auto">
                {types[column.type]}
                {#if locked}
                  <svg aria-label="Type locked" role="img" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="size-4 shrink-0"><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>
                {/if}
              </span>
              <span class="row-start-3 text-xs font-medium text-brand-crimson empty:hidden sm:row-start-auto sm:empty:block">{canFilter && column.filter ? 'Filter on' : ''}</span>
              <span class="col-start-2 row-start-1 text-ink-secondary transition-transform sm:col-start-4" class:rotate-180={open}>
                {@render icon('m6 9 6 6 6-6')}
              </span>
            </Button.Root>
            <DropdownMenu.Root>
              <DropdownMenu.Trigger type="button" aria-label={`More actions for ${label} column`}
                class="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-ink-secondary hover:bg-surface-subtle">
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" class="size-5"><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></svg>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content align="end" sideOffset={4} class="geary-popover z-50 rounded-xl border border-border-subtle bg-surface-card p-1 shadow-lg">
                  <DropdownMenu.Item class={menuItem} disabled={index === 0} onSelect={() => move(index, index - 1)}>Move up</DropdownMenu.Item>
                  <DropdownMenu.Item class={menuItem} disabled={index === columns.length - 1} onSelect={() => move(index, index + 1)}>Move down</DropdownMenu.Item>
                  {#if column.type !== 'name'}
                    <DropdownMenu.Item class={menuItem + ' text-brand-crimson'} onSelect={() => removeColumn(column, count)}>Remove column</DropdownMenu.Item>
                  {/if}
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          </div>
          {#if open}
            <div in:slide={{ duration: motionDuration }} class="grid gap-5 border-t border-border-subtle p-4 sm:grid-cols-2 sm:p-6">
              <label class="grid min-w-0 content-start gap-2 text-sm font-medium">Label
                <input aria-label="Column label" class={field} bind:this={labelInput} required maxlength="80" bind:value={column.label} />
                {#if !column.label.trim()}<span class="text-xs text-ink-secondary">Enter a column label.</span>{/if}
              </label>
              <label class="grid min-w-0 content-start gap-2 text-sm font-medium">Type
                <AdminSelect label="Column type" class={field} disabled={locked} bind:value={column.type}
                  options={column.type === 'name' ? { name: types.name } : editableTypes}
                  onChange={(type) => { if (type === 'links') column.filter = false; }} />
                {#if locked}
                  <span class="text-xs font-normal text-ink-secondary">{column.type === 'name' ? 'Required name column' : 'Type locked because records have saved values.'}</span>
                {/if}
              </label>
              {#if canFilter}
                <div class="flex items-center justify-between gap-3 border-t border-border-subtle pt-4 sm:col-span-2">
                  <label for="column-filter" class="cursor-pointer text-sm font-medium">Show as a filter on the public directory</label>
                  <Switch.Root id="column-filter" bind:checked={column.filter}
                    class="flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full bg-ink-muted p-1 transition-colors data-[state=checked]:bg-brand-crimson-solid">
                    <Switch.Thumb class="size-4 rounded-full bg-white transition-transform data-[state=checked]:translate-x-5" />
                  </Switch.Root>
                </div>
              {/if}
            </div>
          {/if}
        </li>
      {/each}
    </ol>
  </fieldset>
</form>


<style>
  @media (prefers-reduced-motion: no-preference) {
    .shifting {
      transition: transform 180ms ease-out;
    }
  }
</style>
