<script lang="ts">
  import { Combobox } from 'bits-ui';
  import { tick } from "svelte";
  import type { CalendarEvent } from '#lib/calendar-types';

  let { query = $bindable(''), input = $bindable(null), results, onSelect }: {
    query?: string;
    input?: HTMLInputElement | null;
    results: CalendarEvent[];
    onSelect: (event: CalendarEvent) => void;
  } = $props();

  let open = $state(false);
  let keyboardMoved = $state(false);
  let highlighted = $state('');

  async function select(id: string) {
    const event = results.find((item) => item.id === id);
    if (!event) return;
    open = false;
    onSelect(event);
    await tick();
    if (input) input.value = query;
  }
</script>

<Combobox.Root type="single"
  bind:open={() => open && Boolean(query.trim()), (value) => open = value}
  inputValue={query}
  bind:value={() => '', select}
  loop>
  <div class="relative flex min-w-0 items-center">
    <Combobox.Input bind:ref={input} type="search"
      data-calendar-ready={Boolean(input)}
      aria-label="Search academic calendar events"
      placeholder="Search Academic Calendar…"
      onfocus={() => { if (query.trim()) open = true; }}
      oninput={(event) => { query = event.currentTarget.value; keyboardMoved = false; open = true; }}
      onkeydown={(event) => {
        if (event.key === 'ArrowDown' && !keyboardMoved && highlighted === results[0]?.id) event.preventDefault();
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') keyboardMoved = true;
      }}
      class="h-10 w-full rounded-lg border border-border-strong bg-surface-card px-3 pr-10 text-sm outline-offset-2 placeholder:text-ink-muted focus-visible:outline-2 focus-visible:outline-brand-crimson [&::-webkit-search-cancel-button]:hidden" />
    {#if query}
      <button type="button" aria-label="Clear calendar search"
        onclick={() => { query = ''; open = false; input?.focus(); }}
        class="absolute right-0 grid h-10 w-10 cursor-pointer place-items-center text-lg text-ink-secondary hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-crimson">×</button>
    {/if}
    <Combobox.ContentStatic aria-label="Calendar search results"
      class="geary-popover absolute inset-x-0 top-full z-30 mt-1 max-h-64 overflow-y-auto rounded-xl border border-border-subtle bg-surface-card p-1 shadow-xl">
      {#each results as event (event.id)}
        <Combobox.Item value={event.id} label={event.title} onHighlight={() => highlighted = event.id}
          class="flex cursor-pointer flex-wrap items-baseline justify-between gap-x-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-surface-subtle data-highlighted:bg-brand-crimson-wash">
          <span>{event.title}</span>
          <span class="text-xs text-ink-secondary">{event.monthLabel} · {event.dateText}</span>
        </Combobox.Item>
      {:else}
        <Combobox.Item value="__empty__" disabled class="px-3 py-2.5 text-sm text-ink-secondary">No matching events found.</Combobox.Item>
      {/each}
    </Combobox.ContentStatic>
  </div>
</Combobox.Root>
