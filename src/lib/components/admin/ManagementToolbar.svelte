<script lang="ts">
  import { Button } from 'bits-ui';
  import type { Snippet } from 'svelte';

  let {
    query = $bindable(),
    searchLabel,
    actions,
    filters,
    onSearch,
    onReset,
  }: {
    query: string;
    searchLabel: string;
    actions?: Snippet;
    filters?: Snippet;
    onSearch?: () => void;
    onReset?: () => void;
  } = $props();
</script>

<div class="space-y-3">
  <div class="flex flex-wrap items-center justify-between gap-3">
    <label class="relative w-full sm:w-80">
      <span class="sr-only">{searchLabel}</span>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" class="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-muted"><circle cx="11" cy="11" r="7" /><path d="m16 16 4 4" /></svg>
      <input type="search" bind:value={query} oninput={onSearch} placeholder={searchLabel + '…'} class="h-11 w-full rounded-lg border border-border-strong bg-surface-card pl-10 pr-3 text-sm text-ink-primary placeholder:text-ink-muted" />
    </label>
    {#if actions}
      <div class="flex flex-wrap items-center gap-2">
        {@render actions()}
      </div>
    {/if}
  </div>

  {#if filters || onReset}
    <div class="flex flex-wrap items-center gap-2" role="group" aria-label="Filters and sorting">
      {@render filters?.()}
      {#if onReset}
        <Button.Root type="button" onclick={onReset} class="min-h-11 cursor-pointer rounded-lg px-3 text-sm font-medium text-brand-crimson hover:bg-brand-crimson-wash">Clear filters</Button.Root>
      {/if}
    </div>
  {/if}
</div>
