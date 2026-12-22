<script lang="ts">
  import { CALENDAR_WORKSPACE_WEEKS, buildMonthGrid, formatCalendarDay } from '#lib/calendar';
  import CalendarIcon from './CalendarIcon.svelte';

  const { month, label, today, selectedDate, canPrevious, canNext, step, onDay }: {
    month: string;
    label: string;
    today: string;
    selectedDate: string;
    canPrevious: boolean;
    canNext: boolean;
    step: (delta: number) => void;
    onDay: (date: string, trigger: HTMLButtonElement) => void;
  } = $props();
  const weeks = $derived(buildMonthGrid(month, [], undefined, CALENDAR_WORKSPACE_WEEKS).weeks);
  const weekdays = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  const button = 'grid size-7 cursor-pointer place-items-center rounded-md hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-brand-crimson disabled:opacity-50';
</script>

<section aria-label="Mini-calendar">
  <div class="mb-1 flex items-center justify-between gap-1">
    <p class="text-sm font-semibold">{label}</p>
    <div class="flex">
      <button type="button" aria-label="Previous month in mini-calendar" disabled={!canPrevious} onclick={() => step(-1)} class={button}><CalendarIcon name="previous" /></button>
      <button type="button" aria-label="Next month in mini-calendar" disabled={!canNext} onclick={() => step(1)} class={button}><CalendarIcon name="next" /></button>
    </div>
  </div>

  <div class="grid grid-cols-7 place-items-center text-center text-xs">
    {#each weekdays as day, index (index)}
      <span aria-hidden="true" class="py-1 font-medium text-ink-secondary">{day}</span>
    {/each}
  </div>
  {#key month}
  <div class="calendar-month-enter grid grid-cols-7 place-items-center text-center text-xs">
    {#each weeks as week (week.days[0]!.date)}
      {#each week.days as day (day.date)}
        <button type="button" aria-label={formatCalendarDay(day.date)}
          aria-current={day.date === today ? 'date' : undefined}
          aria-pressed={day.date === selectedDate}
          onclick={(event) => onDay(day.date, event.currentTarget)}
          class="grid size-7 cursor-pointer place-items-center rounded-full font-medium hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-brand-crimson"
          class:bg-brand-crimson-solid={day.date === today}
          class:text-white={day.date === today}
          class:ring-2={day.date === selectedDate}
          class:ring-brand-crimson={day.date === selectedDate}
          class:text-ink-secondary={!day.inMonth && day.date !== today}>{day.day}</button>
      {/each}
    {/each}
  </div>
  {/key}
</section>
