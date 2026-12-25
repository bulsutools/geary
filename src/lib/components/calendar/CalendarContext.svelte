<script lang="ts">
  import ContributionDialog from '../ContributionDialog.svelte';
  import DirectoryRelatedRecords from '../DirectoryRelatedRecords.svelte';
  import type { ResourceAction } from '#lib/resource-links';
  import { tick } from 'svelte';
  import { CALENDAR_CATEGORY_MAP, type CalendarEvent } from '#lib/calendar-types';
  import { formatCalendarDay, parseEventDateSpans } from '#lib/calendar';
  import CalendarOverlay from './CalendarOverlay.svelte';

  let { relationships = {}, turnstileSiteKey, open = $bindable(false), mobile, anchor, returnFocus, date, events, event = $bindable(null), presidentialNote, onAdd, onEdit, onDelete }: {
    relationships?: Record<string, ResourceAction[]>;
    turnstileSiteKey?: string;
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
  let contributionOpen = $state(false);
  let contributionContext = $state<{ slug: string; title: string; entityId?: string } | null>(null);
  let contributionTrigger: HTMLElement | undefined = $state();
  async function openContribution(context: { slug: string; title: string; entityId?: string }) {
    contributionContext = context;
    contributionTrigger = returnFocus();
    open = false;
    await tick();
    contributionOpen = true;
  }
  const eventContext = (selected: CalendarEvent) => ({ slug: selected.id, title: selected.title, entityId: 'event:' + selected.id });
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

    <DirectoryRelatedRecords actions={relationships['event:' + event.id]} variant="calendar" />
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
    {:else if turnstileSiteKey !== undefined}
      {@const selected = event}
      <div class="mt-3 flex flex-wrap gap-2 border-t border-border-subtle pt-3">
        <button type="button" class={actionClass + ' gap-1.5'} onclick={() => void openContribution(eventContext(selected))}>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-3.5 w-3.5 shrink-0"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /><path d="M12 7v6M9 10h6" /></svg>
          Suggest an edit
        </button>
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
    {#if !onEdit && !onDelete && turnstileSiteKey !== undefined}
      <div class="mt-3 flex flex-wrap gap-2 border-t border-border-subtle pt-3">
        <button type="button" class={actionClass + ' gap-1.5'} onclick={() => void openContribution({ slug: date ? 'day:' + date : 'dates-to-be-announced', title })}>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-3.5 w-3.5 shrink-0"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /><path d="M12 7v6M9 10h6" /></svg>
          Suggest an edit
        </button>
      </div>
    {/if}
  {/if}
</CalendarOverlay>

{#if contributionContext && turnstileSiteKey !== undefined}
  {#key contributionContext.slug}
    <ContributionDialog
      bind:open={contributionOpen}
      context={{ type: 'calendar', ...contributionContext }}
      siteKey={turnstileSiteKey}
      returnFocus={contributionTrigger}
    />
  {/key}
{/if}
