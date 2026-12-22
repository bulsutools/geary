<script lang="ts">
  import { type CalendarScheduleGroup } from '#lib/calendar';
  import { CALENDAR_CATEGORY_MAP, type CalendarEvent } from '#lib/calendar-types';

  const dateFormatter = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

  function formatDate(date: string) {
    return dateFormatter.format(new Date(date + 'T00:00:00Z'));
  }

  const { groups, label, today, selectedDate, onEvent, onDay }: {
    groups: CalendarScheduleGroup[];
    label: string;
    today: string;
    selectedDate: string;
    onDay?: (date: string, anchor: HTMLElement) => void;
    onEvent: (event: CalendarEvent, date: string, anchor: HTMLElement) => void;
  } = $props();
</script>

<section aria-label={label + ' schedule'} class="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain bg-surface-card">
  {#key label}
  <div class="calendar-month-enter">
  {#each groups as group (group.date)}
    <section class="mx-auto max-w-4xl border-b border-border-subtle px-3 py-3 sm:flex sm:gap-4 sm:px-5">
      <h3 aria-current={group.date === today ? 'date' : undefined}
        class="mb-1.5 font-heading text-sm font-bold text-ink-secondary sm:mb-0 sm:w-40 sm:shrink-0 sm:pt-3"
        class:text-brand-crimson={group.date === today || group.date === selectedDate}>
        {#if onDay && group.date}
          <button type="button" aria-haspopup="dialog" class="-mx-1 min-h-11 cursor-pointer rounded-md px-1 text-left hover:bg-surface-subtle hover:text-brand-crimson"
            onclick={(event) => onDay?.(group.date, event.currentTarget)}>
            {formatDate(group.date)}
            {#if group.date === today}<span class="ml-1 text-xs">(Today)</span>{/if}
          </button>
        {:else}
          {group.date ? formatDate(group.date) : 'Dates to be announced'}
          {#if group.date === today}<span class="ml-1 text-xs">(Today)</span>{/if}
        {/if}
      </h3>
      <ul class="min-w-0 flex-1 divide-y divide-border-subtle">
        {#each group.entries as { event, spans } (event.id)}
          <li>
            <button type="button" aria-haspopup="dialog" data-calendar-event={event.id}
              onclick={(e) => onEvent(event, group.date, e.currentTarget)}
              class={'cal-cat-' + event.category + ' flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-2.5 text-left text-ink-primary hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-brand-crimson'}>
              <span aria-hidden="true" class="cal-dot h-8 w-1 shrink-0 rounded-full"></span>
              <span class="min-w-0 break-words text-sm font-semibold">
                {event.title}
                <span class="block text-xs font-normal text-ink-secondary">
                  {CALENDAR_CATEGORY_MAP[event.category].label}{#if spans.length}
                    · {spans.map((span) => span.start === span.end ? formatDate(span.start) : `${formatDate(span.start)} – ${formatDate(span.end)}`).join(', ')}
                  {/if}
                </span>
              </span>
            </button>
          </li>
        {/each}
      </ul>
    </section>
  {:else}
    <p class="p-5 text-sm text-ink-secondary">No matching events in {label}.</p>
  {/each}
  </div>
  {/key}
</section>
