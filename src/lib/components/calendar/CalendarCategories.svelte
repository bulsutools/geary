<script lang="ts">
  import { CALENDAR_CATEGORIES, type CalendarCategory } from '#lib/calendar-types';
  let { selected = $bindable() }: { selected: CalendarCategory[] } = $props();

  function toggle(category: CalendarCategory) {
    selected = selected.includes(category) ? selected.filter((item) => item !== category) : [...selected, category];
  }
</script>

<div role="group" aria-label="Filter calendar events by category" class="space-y-px">
  <button type="button" aria-pressed={!selected.length} onclick={() => selected = []}
    class="flex min-h-11 md:min-h-9 w-full cursor-pointer items-center gap-2 rounded-md px-2 text-left text-sm hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-brand-crimson">
    <span aria-hidden="true" class="grid h-4 w-4 place-items-center rounded-sm border border-border-strong text-xs text-brand-crimson">{selected.length ? '' : '✓'}</span>
    All Events
  </button>
  {#each CALENDAR_CATEGORIES as category (category.id)}
    <button type="button" aria-pressed={selected.includes(category.id)} onclick={() => toggle(category.id)}
      class={'cal-cat-' + category.id + ' flex min-h-11 md:min-h-9 w-full cursor-pointer items-center gap-2 rounded-md px-2 text-left text-sm hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-brand-crimson'}>
      <span aria-hidden="true" class="cal-badge grid h-4 w-4 place-items-center rounded-sm border text-xs">{selected.includes(category.id) ? '✓' : ''}</span>
      {category.label}
    </button>
  {/each}
</div>
