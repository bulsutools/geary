<script lang="ts">
  import DirectoryRelatedRecords from '../DirectoryRelatedRecords.svelte';
  import type { ResourceAction } from '#lib/resource-links';
  import { tick } from 'svelte';
  import { CALENDAR_CATEGORY_MAP, type CalendarEvent } from '#lib/calendar-types';
  import { formatCalendarDay, parseEventDateSpans } from '#lib/calendar';
  import CalendarOverlay from './CalendarOverlay.svelte';

  let { relationships = {}, open = $bindable(false), mobile, anchor, returnFocus, date, events, event = $bindable(null), presidentialNote, onAdd, onEdit, onDelete }: {
    relationships?: Record<string, ResourceAction[]>;
    open?: boolean;
    mobile: boolean;
    anchor?: HTMLElement;
    returnFocus: () => HTMLElement | undefined;
    date: string;
    events: CalendarEvent[];
    event?: CalendarEvent | null;
    presidentialNote: string;
    onAdd?: (date: string, trigger?: HTMLElement) => void;
    onEdit?: (event: CalendarEvent, trigger?: HTMLElement) => void;
    onDelete?: (event: CalendarEvent, trigger?: HTMLElement) => void;
  } = $props();

  const actionClass = 'inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-border-strong px-3 text-sm font-semibold hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-brand-crimson';

  async function handoff(action: (trigger?: HTMLElement) => void) {
    const trigger = returnFocus();
    open = false;
    await tick();
    action(trigger);
  }

  let showBack = $state(false);
  const title = $derived(event?.title ?? (date ? formatCalendarDay(date) : 'Events with dates to be announced'));
  const count = $derived(events.length);
  const eventDates = $derived(event ? parseEventDateSpans(event) : undefined);

  $effect(() => {
    if (!open) showBack = false;
  });

  async function showDetails(item: CalendarEvent | null) {
    event = item;
    showBack = Boolean(item);
    await tick();
    document.getElementById('calendar-context-title')?.focus({ preventScroll: true });
  }
</script>

<CalendarOverlay bind:open {mobile} {anchor} {title} id="calendar-context-title" {returnFocus} closeLabel="Close calendar details">
  {#if event}
    <p class={'cal-cat-' + event.category + ' mt-1 flex items-center gap-2 text-sm font-medium'}>
      <span aria-hidden="true" class="cal-dot size-2 rounded-full"></span>{CALENDAR_CATEGORY_MAP[event.category].label}
    </p>
    <ul class="mt-2 space-y-1 text-sm text-ink-secondary">
      {#each eventDates?.spans ?? [] as span (span.start + span.end)}
        <li>{formatCalendarDay(span.start)}{#if span.end !== span.start} – {formatCalendarDay(span.end)}{/if}</li>
      {:else}
        <li>{event.monthLabel} · Date to be announced</li>
      {/each}
    </ul>
    {#if onEdit && event.lifecycle && event.lifecycle !== 'active'}
      <p class="mt-2 text-sm font-medium capitalize text-ink-secondary">{event.lifecycle}</p>
    {/if}
    {#if event.subjectToPresidentialChange}<p class="mt-3 text-sm text-ink-secondary">{presidentialNote}</p>{/if}

    <DirectoryRelatedRecords actions={relationships['event:' + event.id]} />
    {#if onEdit || onDelete}
      {@const selected = event}
      <div class="mt-3 flex flex-wrap gap-2 border-t border-border-subtle pt-3">
        {#if onEdit}
          <button type="button" class={actionClass} onclick={() => void handoff((trigger) => onEdit?.(selected, trigger))}>Edit event</button>
        {/if}
        {#if onDelete}
          <button type="button" class={actionClass + ' text-brand-crimson'} onclick={() => void handoff((trigger) => onDelete?.(selected, trigger))}>Delete event</button>
        {/if}
      </div>
    {/if}
    {#if showBack}
      <button type="button" onclick={() => showDetails(null)} class="mt-3 min-h-10 cursor-pointer rounded-lg border border-border-strong px-3 text-sm hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-brand-crimson">Back to events</button>
    {/if}
  {:else}
    <p class="mt-1 text-sm text-ink-secondary">{count ? count + (count === 1 ? ' event' : ' events') : 'No events on this date.'}</p>
    {#if count}
      <ul class="mt-2 divide-y divide-border-subtle">
        {#each events as item (item.id)}
          <li>
            <button type="button" onclick={() => showDetails(item)}
              class={'cal-cat-' + item.category + ' flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-left hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-brand-crimson'}>
              <span aria-hidden="true" class="cal-dot h-7 w-1 shrink-0 rounded-full"></span>
              <span class="min-w-0 break-words text-sm font-medium">{item.title}
                <span class="block text-xs font-normal text-ink-secondary">{CALENDAR_CATEGORY_MAP[item.category].label}</span>
              </span>
            </button>
          </li>
        {/each}
      </ul>
    {/if}
    {#if onAdd && date}
      <div class="mt-3 flex flex-wrap gap-2 border-t border-border-subtle pt-3">
        <button type="button" class={actionClass + ' bg-brand-crimson-solid text-white hover:bg-brand-crimson-solid hover:opacity-90'} onclick={() => void handoff((trigger) => onAdd?.(date, trigger))}>Add event</button>
      </div>
    {/if}
  {/if}
</CalendarOverlay>
