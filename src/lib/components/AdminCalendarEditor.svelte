<script lang="ts">
  import DirectoryRelationships from './DirectoryRelationships.svelte';
  import { onMount, untrack } from 'svelte';
  import { page } from '$app/state';
  import { enhance } from '$app/forms';
  import { Dialog } from 'bits-ui';
  import type { CalendarApiResponse } from '#lib/calendar-types';
  type PageProps = {
    data: CalendarApiResponse & { months: ReturnType<typeof import('#lib/calendar').calendarMonths> };
    form?: Record<string, unknown> | null;
  };
  import type { CalendarCategory, CalendarEvent } from '#lib/calendar-types';
  import {
    buildMonthGrid,
    filterCalendarEvents,
    formatIsoDateReadable,
    getDefaultCalendarMonth,
    getDefaultSelectedDate,
    getTodayIso,
    parseEventDateSpans,
  } from '#lib/calendar';

  const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
  const MONTH_ABBR = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ] as const;

  const { data, form }: PageProps = $props();

  const todayIso = getTodayIso();
  const defaultMonth = untrack(() => getDefaultCalendarMonth(new Date(), data.months));
  const defaultSelected = getDefaultSelectedDate(defaultMonth);

  let activeMonth = $state(defaultMonth);
  let selectionMode = $state<'date' | 'event'>('date');
  let selectedDate = $state(defaultSelected);
  let query = $state('');
  let filterCategory = $state<'all' | CalendarCategory>('all');

  let metaDialogOpen = $state(false);
  let editEventDialogOpen = $state(false);
  let addEventDialogOpen = $state(false);
  let dayEventsDialogOpen = $state(false);

  let editLifecycle = $state<NonNullable<CalendarEvent['lifecycle']>>('active');
  let editId = $state('');
  let editStartDate = $state(defaultSelected);
  let editEndDate = $state(defaultSelected);
  let editTba = $state(false);
  let editTitle = $state('');
  let editCategory = $state<CalendarCategory>('undergraduate');
  let editPresidential = $state(false);

  let addStartDate = $state(defaultSelected);
  let addEndDate = $state(defaultSelected);
  let addTba = $state(false);
  let addTitle = $state('');
  let addCategory = $state<CalendarCategory>('undergraduate');
  let addPresidential = $state(false);

  let metaAcademicYear = $state('');
  let metaSourceLabel = $state('');
  let metaSourceUrl = $state('');
  let metaPresidentialNote = $state('');
  let isSubmitting = $state(false);

  $effect(() => {
    metaAcademicYear = data.meta.academicYear;
    metaSourceLabel = data.meta.sourceLabel;
    metaSourceUrl = data.meta.sourceUrl;
    metaPresidentialNote = data.meta.presidentialNote;
    isSubmitting = false;
  });

  function formatEventDateFields(
    startIso: string,
    endIso: string,
    isTba: boolean,
  ): { month: string; dateText: string } {
    const month = startIso ? startIso.slice(0, 7) : activeMonth;
    if (isTba || !startIso) {
      return { month, dateText: 'TBA' };
    }
    const startDay = Number.parseInt(startIso.slice(8, 10), 10);
    if (!endIso || endIso <= startIso) {
      return { month, dateText: String(startDay) };
    }
    if (endIso.slice(0, 7) === month) {
      const endDay = Number.parseInt(endIso.slice(8, 10), 10);
      return { month, dateText: `${startDay} to ${endDay}` };
    }
    const endMonthNum = Number.parseInt(endIso.slice(5, 7), 10);
    const endDay = Number.parseInt(endIso.slice(8, 10), 10);
    return { month, dateText: `${startDay} to ${MONTH_ABBR[endMonthNum - 1]} ${endDay}` };
  }

  const derivedEditDate = $derived(formatEventDateFields(editStartDate, editEndDate, editTba));
  const derivedAddDate = $derived(formatEventDateFields(addStartDate, addEndDate, addTba));

  const filteredEvents = $derived(
    filterCalendarEvents(
      data.events,
      query,
      filterCategory === 'all' ? [] : [filterCategory],
    ),
  );

  const gridModel = $derived(buildMonthGrid(activeMonth, filteredEvents));
  const selectedDayEvents = $derived(gridModel.eventsByDate[selectedDate] ?? []);
  const activeMonthIndex = $derived(data.months.findIndex((m) => m.month === activeMonth));
  const loadedEvent = $derived(editId ? data.events.find((e) => e.id === editId) ?? null : null);

  const isMetaDirty = $derived(
    metaAcademicYear !== data.meta.academicYear ||
      metaSourceLabel !== data.meta.sourceLabel ||
      metaSourceUrl !== data.meta.sourceUrl ||
      metaPresidentialNote !== data.meta.presidentialNote,
  );

  const isEditEventDirty = $derived(
    Boolean(loadedEvent) &&
      (editTitle !== loadedEvent!.title ||
        editCategory !== loadedEvent!.category ||
        editLifecycle !== (loadedEvent!.lifecycle ?? 'active') ||
        editPresidential !== Boolean(loadedEvent!.subjectToPresidentialChange) ||
        derivedEditDate.month !== loadedEvent!.month ||
        derivedEditDate.dateText !== loadedEvent!.dateText),
  );

  const isDirty = $derived(isMetaDirty || isEditEventDirty || addTitle.trim().length > 0);

  function goToMonth(month: string) {
    activeMonth = month;
    if (!selectedDate.startsWith(month)) {
      selectedDate = getDefaultSelectedDate(month);
    }
  }

  function stepMonth(delta: number) {
    const next = data.months[activeMonthIndex + delta];
    if (next) goToMonth(next.month);
  }

  function selectEvent(event: CalendarEvent) {
    selectionMode = 'event';
    selectedDate = '';
    editId = event.id;
    editLifecycle = event.lifecycle ?? 'active';
    const { spans, tba } = parseEventDateSpans(event);
    if (spans.length > 0) {
      editStartDate = spans[0]!.start;
      editEndDate = spans[spans.length - 1]!.end;
      editTba = false;
    } else {
      editStartDate = `${event.month}-01`;
      editEndDate = `${event.month}-01`;
      editTba = tba;
    }
    editTitle = event.title;
    editCategory = event.category;
    editPresidential = Boolean(event.subjectToPresidentialChange);
    if (data.months.some((m) => m.month === event.month)) {
      goToMonth(event.month);
    }
    dayEventsDialogOpen = false;
  }

  onMount(() => {
    const event = data.events.find((item) => item.id === page.url.searchParams.get('event'));
    if (event) selectEvent(event);
  });

  function openAddEvent(prefillDate?: string) {
    const date = prefillDate || selectedDate || getDefaultSelectedDate(activeMonth);
    addStartDate = date;
    addEndDate = date;
    addTba = false;
    addTitle = '';
    addCategory = 'undergraduate';
    addPresidential = false;
    addEventDialogOpen = true;
  }

  function selectDay(isoDate: string) {
    selectionMode = 'date';
    editId = '';
    selectedDate = isoDate;
    const cellMonth = isoDate.slice(0, 7);
    if (cellMonth !== activeMonth && data.months.some((m) => m.month === cellMonth)) {
      activeMonth = cellMonth;
    }
  }
</script>

<div class="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col gap-4">
  <div class="flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface-card px-4 py-3">
    <div class="flex min-w-0 items-center gap-3">
      <h1 class="truncate font-heading text-base font-bold text-ink-primary sm:text-lg">
        Academic Calendar
      </h1>
      <span class="shrink-0 rounded-full bg-surface-subtle px-2.5 py-0.5 text-xs font-medium text-ink-secondary">
        {data.events.length} events
      </span>
      <span
        role="status"
        class={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
          isDirty
            ? 'border-brand-crimson/30 bg-brand-crimson-wash text-brand-crimson'
            : 'border-border-subtle bg-canvas-paper text-ink-secondary'
        }`}
      >
        <span
          aria-hidden="true"
          class={`h-1.5 w-1.5 rounded-full ${
            isSubmitting
              ? 'bg-brand-gold animate-pulse'
              : isDirty
                ? 'bg-brand-crimson'
                : 'bg-emerald-600 dark:bg-emerald-400'
          }`}
        ></span>
        {isSubmitting
          ? 'Saving…'
          : isDirty
            ? 'Unsaved changes'
            : form?.deletedEvent
              ? 'Event deleted'
              : 'Saved'}
      </span>
    </div>

    <div class="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onclick={() => (metaDialogOpen = true)}
        class="cursor-pointer rounded-lg border border-border-subtle bg-canvas-paper px-3 py-2 text-xs font-semibold text-ink-primary hover:border-brand-crimson hover:text-brand-crimson"
      >
        Edit Calendar
      </button>
      {#if selectionMode === 'event' && loadedEvent}
        <button
          type="button"
          onclick={() => {
            selectEvent(loadedEvent);
            editEventDialogOpen = true;
          }}
          class="cursor-pointer rounded-lg bg-brand-crimson-solid px-4 py-2 text-xs font-semibold text-white hover:opacity-95"
        >
          Edit Event
        </button>
      {:else}
        <button
          type="button"
          onclick={() => openAddEvent(selectedDate)}
          class="cursor-pointer rounded-lg bg-brand-crimson-solid px-4 py-2 text-xs font-semibold text-white hover:opacity-95"
        >
          Add Event
        </button>
      {/if}
    </div>
  </div>

  {#if form?.error}
    <div role="alert" class="shrink-0 rounded-lg border border-brand-crimson/30 bg-brand-crimson-wash px-4 py-3 text-sm text-brand-crimson">
      {form.error}
    </div>
  {/if}

  <section class="flex min-h-[540px] flex-1 flex-col overflow-hidden rounded-xl border border-border-subtle bg-surface-card lg:min-h-0">
    <div class="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border-subtle px-4 py-3">
      <div class="flex items-center gap-1.5">
        <button
          type="button"
          onclick={() => stepMonth(-1)}
          disabled={activeMonthIndex <= 0}
          aria-label="Previous month"
          class="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-border-subtle bg-canvas-paper text-ink-secondary hover:border-brand-crimson hover:text-brand-crimson disabled:cursor-not-allowed disabled:opacity-40"
        >
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" class="h-4 w-4">
            <path d="m12.5 5-5 5 5 5" />
          </svg>
        </button>
        <select
          aria-label="Select month"
          value={activeMonth}
          onchange={(e) => goToMonth(e.currentTarget.value)}
          class="h-9 rounded-lg border border-border-strong bg-canvas-paper px-3 font-heading text-sm font-semibold text-ink-primary"
        >
          {#each data.months as m (m.month)}
            <option value={m.month}>{m.label}</option>
          {/each}
        </select>
        <button
          type="button"
          onclick={() => stepMonth(1)}
          disabled={activeMonthIndex >= data.months.length - 1}
          aria-label="Next month"
          class="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-border-subtle bg-canvas-paper text-ink-secondary hover:border-brand-crimson hover:text-brand-crimson disabled:cursor-not-allowed disabled:opacity-40"
        >
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" class="h-4 w-4">
            <path d="m7.5 5 5 5-5 5" />
          </svg>
        </button>
      </div>

      <div class="flex flex-1 flex-wrap items-center justify-end gap-2">
        <input
          type="search"
          bind:value={query}
          placeholder="Filter events..."
          class="h-9 w-full min-w-[160px] max-w-xs rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary placeholder:text-ink-muted"
        />
        <select
          aria-label="Filter by category"
          bind:value={filterCategory}
          class="h-9 rounded-lg border border-border-strong bg-canvas-paper px-2.5 text-xs font-medium text-ink-primary"
        >
          <option value="all">All categories</option>
          {#each data.categories as cat (cat.id)}
            <option value={cat.id}>{cat.label}</option>
          {/each}
        </select>
      </div>
    </div>

    <div class="grid shrink-0 grid-cols-7 border-b border-border-subtle bg-surface-subtle/60 py-2 text-center text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
      {#each WEEKDAYS as day (day)}
        <div>{day}</div>
      {/each}
    </div>

    <div
      class="grid min-h-0 flex-1 overflow-y-auto [scrollbar-width:thin]"
      style={`grid-template-rows: repeat(${gridModel.weeks.length}, minmax(105px, 1fr));`}
    >
      {#each gridModel.weeks as week, weekIdx (weekIdx)}
        <div class="relative min-h-0 border-b border-border-subtle/70 last:border-b-0">
          <div class="grid h-full grid-cols-7">
            {#each week.days as cell (cell.date)}
              {@const isSelected = selectionMode === 'date' && cell.date === selectedDate}
              {@const isToday = cell.date === todayIso}
              <div class="relative h-full min-h-0 border-r border-border-subtle/70 last:border-r-0">
                <button
                  type="button"
                  aria-label={formatIsoDateReadable(cell.date)}
                  aria-pressed={isSelected}
                  onclick={() => selectDay(cell.date)}
                  class={`flex h-full w-full min-h-0 cursor-pointer flex-col items-center justify-start px-1.5 pt-1 pb-1 text-center transition-colors focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-brand-crimson ${
                    isSelected
                      ? 'bg-brand-crimson-wash ring-2 ring-inset ring-brand-crimson'
                      : cell.inMonth
                        ? 'bg-surface-card hover:bg-surface-subtle/40'
                        : 'bg-surface-subtle/25 text-ink-secondary hover:bg-surface-subtle/50'
                  }`}
                >
                  <span
                    class={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-medium tabular-nums ${
                      isSelected
                        ? 'bg-brand-crimson-solid text-white font-bold shadow-xs'
                        : isToday
                          ? 'bg-brand-crimson text-white font-semibold'
                          : cell.inMonth
                            ? 'text-ink-primary'
                            : 'text-ink-muted'
                    }`}
                  >
                    {cell.day}
                  </span>
                </button>

                {#if cell.overflowCount > 0}
                  <button
                    type="button"
                    onclick={() => {
                      selectDay(cell.date);
                      dayEventsDialogOpen = true;
                    }}
                    class="absolute bottom-1 left-1.5 cursor-pointer text-[11px] font-semibold leading-normal text-ink-secondary hover:text-brand-crimson"
                  >
                    +{cell.overflowCount} more
                  </button>
                {/if}
              </div>
            {/each}
          </div>

          <div class="pointer-events-none absolute inset-x-0 top-8 grid grid-cols-7 gap-y-0.5">
            {#each week.visibleSegments as seg (`${seg.event.id}-${seg.startCol}-${seg.lane}`)}
              {@const isActiveEvent = editId === seg.event.id}
              {@const isSolidBar =
                seg.endCol > seg.startCol ||
                seg.continuesBefore ||
                seg.continuesAfter ||
                seg.event.category === 'holiday'}
              <button
                type="button"
                title={`${seg.event.title} (${seg.event.dateText})`}
                onclick={() => selectEvent(seg.event)}
                style={`grid-column: ${seg.startCol + 1} / ${seg.endCol + 2}; grid-row: ${seg.lane + 1};`}
                class={`cal-cat-${seg.event.category} pointer-events-auto flex h-[20px] min-w-0 cursor-pointer items-center gap-1.5 overflow-hidden whitespace-nowrap px-1.5 text-left text-[11px] leading-none transition-all focus-visible:outline-2 focus-visible:outline-brand-crimson ${
                  seg.continuesBefore ? 'ml-0 rounded-l-none' : 'ml-1 rounded-l-[5px]'
                } ${
                  seg.continuesAfter ? 'mr-0 rounded-r-none' : 'mr-1.5 rounded-r-[5px]'
                } ${
                  isSolidBar
                    ? 'bg-[var(--cal-dot)] text-white dark:bg-[var(--cal-bg)] dark:text-[var(--cal-ink)] font-medium hover:opacity-90'
                    : 'bg-canvas-paper/85 text-ink-primary font-medium hover:bg-surface-subtle'
                } ${
                  isActiveEvent
                    ? isSolidBar
                      ? 'z-10 ring-2 ring-brand-crimson ring-offset-1 ring-offset-surface-card shadow-sm'
                      : 'z-10 bg-brand-crimson-wash font-semibold text-brand-crimson ring-2 ring-brand-crimson shadow-xs'
                    : ''
                }`}
              >
                {#if !isSolidBar}
                  <span aria-hidden="true" class="cal-dot h-2 w-2 shrink-0 rounded-full"></span>
                {/if}
                <span class="min-w-0 truncate">{seg.event.title}</span>
              </button>
            {/each}
          </div>
        </div>
      {/each}
    </div>

    {#if gridModel.tbaEvents.length > 0}
      <div class="flex shrink-0 flex-wrap items-center gap-2 border-t border-border-subtle bg-surface-subtle/50 px-4 py-2.5">
        <span class="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">TBA</span>
        {#each gridModel.tbaEvents as event (event.id)}
          <button
            type="button"
            onclick={() => selectEvent(event)}
            class={`cal-cat-${event.category} inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium text-ink-primary hover:border-brand-crimson ${
              editId === event.id
                ? 'border-brand-crimson bg-brand-crimson-wash ring-2 ring-brand-crimson'
                : 'border-border-subtle bg-canvas-paper'
            }`}
          >
            <span aria-hidden="true" class="cal-dot h-2 w-2 rounded-full"></span>
            <span>{event.title}</span>
          </button>
        {/each}
      </div>
    {/if}
  </section>
</div>

<Dialog.Root bind:open={metaDialogOpen}>
  <Dialog.Portal>
    <Dialog.Overlay class="fixed inset-0 z-50 bg-black/50" />
    <Dialog.Content class="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border-subtle bg-surface-card p-6 text-ink-primary shadow-2xl">
      <div class="flex items-center justify-between gap-3">
        <Dialog.Title class="font-heading text-lg font-bold text-ink-primary">
          Edit Calendar
        </Dialog.Title>
        <Dialog.Close type="button" class="cursor-pointer rounded-lg px-2 py-1 text-xs font-medium text-ink-muted hover:bg-surface-subtle hover:text-ink-primary">
          ✕
        </Dialog.Close>
      </div>
      <form
        method="POST"
        action="?/saveMeta"
        use:enhance={({ cancel }) => {
          if (metaAcademicYear !== data.meta.academicYear && !window.confirm(
            'Changing the academic year keeps existing events in their original cycle. Previous cycle deadlines will stop appearing as upcoming on guides. Continue?',
          )) {
            cancel();
            return;
          }
          isSubmitting = true;
          return async ({ update, result }) => {
            await update();
            isSubmitting = false;
            if (result.type === 'success') metaDialogOpen = false;
          };
        }}
        class="mt-4 grid grid-cols-1 gap-3.5"
      >
        <label class="block text-sm">
          <span class="font-medium text-ink-primary">Academic Year</span>
          <input name="academicYear" bind:value={metaAcademicYear} required class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
        </label>
        <label class="block text-sm">
          <span class="font-medium text-ink-primary">Source Label</span>
          <input name="sourceLabel" bind:value={metaSourceLabel} required class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
        </label>
        <label class="block text-sm">
          <span class="font-medium text-ink-primary">Source URL</span>
          <input name="sourceUrl" type="url" bind:value={metaSourceUrl} required class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
        </label>
        <label class="block text-sm">
          <span class="font-medium text-ink-primary">Presidential Note</span>
          <input name="presidentialNote" bind:value={metaPresidentialNote} required class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
        </label>
        <div class="mt-2 flex justify-end gap-2">
          <Dialog.Close type="button" class="cursor-pointer rounded-lg border border-border-strong px-4 py-2 text-sm font-semibold text-ink-primary hover:bg-surface-subtle">
            Cancel
          </Dialog.Close>
          <button type="submit" class="cursor-pointer rounded-lg bg-brand-crimson-solid px-4 py-2 text-sm font-semibold text-white hover:opacity-95">
            Save metadata
          </button>
        </div>
      </form>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>

<Dialog.Root bind:open={editEventDialogOpen}>
  <Dialog.Portal>
    <Dialog.Overlay class="fixed inset-0 z-50 bg-black/50" />
    <Dialog.Content class="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-h-[90dvh] max-w-lg overflow-y-auto -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border-subtle bg-surface-card p-6 text-ink-primary shadow-2xl">
      <div class="flex items-center justify-between gap-3">
        <Dialog.Title class="font-heading text-lg font-bold text-ink-primary">
          Edit Event
        </Dialog.Title>
        <Dialog.Close type="button" class="cursor-pointer rounded-lg px-2 py-1 text-xs font-medium text-ink-muted hover:bg-surface-subtle hover:text-ink-primary">
          ✕
        </Dialog.Close>
      </div>

      <form
        id="modal-edit-event-form"
        method="POST"
        action="?/saveEvent"
        use:enhance={() => {
          isSubmitting = true;
          return async ({ update, result }) => {
            await update();
            isSubmitting = false;
            if (result.type === 'success') editEventDialogOpen = false;
          };
        }}
        class="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2"
      >
        <label class="block text-sm">Event status
          <select name="lifecycle" bind:value={editLifecycle} class="mt-1 block h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3">
            <option value="active">Active</option>
            <option value="cancelled">Cancelled</option>
            <option value="archived">Archived</option>
          </select>
        </label>
        <input type="hidden" name="id" value={editId} />
        <input type="hidden" name="month" value={derivedEditDate.month} />
        <input type="hidden" name="dateText" value={derivedEditDate.dateText} />
        <label class="block text-sm">
          <span class="font-medium text-ink-primary">Start Date</span>
          <input
            type="date"
            bind:value={editStartDate}
            disabled={editTba}
            required={!editTba}
            onchange={() => {
              if (editEndDate && editEndDate < editStartDate) {
                editEndDate = editStartDate;
              }
            }}
            class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary disabled:opacity-50"
          />
        </label>
        <label class="block text-sm">
          <span class="font-medium text-ink-primary">End Date</span>
          <input
            type="date"
            bind:value={editEndDate}
            min={editStartDate}
            disabled={editTba}
            required={!editTba}
            class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary disabled:opacity-50"
          />
        </label>
        <label class="flex items-center gap-2 text-xs font-medium text-ink-secondary sm:col-span-2">
          <input type="checkbox" bind:checked={editTba} class="h-4 w-4 accent-brand-crimson" />
          TBA (no fixed date)
        </label>
        <label class="block text-sm sm:col-span-2">
          <span class="font-medium text-ink-primary">Category</span>
          <select
            name="category"
            bind:value={editCategory}
            class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary"
          >
            {#each data.categories as cat (cat.id)}
              <option value={cat.id}>{cat.label}</option>
            {/each}
          </select>
        </label>
        <label class="block text-sm sm:col-span-2">
          <span class="font-medium text-ink-primary">Title</span>
          <input
            name="title"
            bind:value={editTitle}
            required
            placeholder="Event title..."
            class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary"
          />
        </label>
        <label class="flex items-center gap-2 text-sm text-ink-primary sm:col-span-2">
          <input
            type="checkbox"
            name="subjectToPresidentialChange"
            bind:checked={editPresidential}
            class="h-4 w-4 accent-brand-crimson"
          />
          Subject to presidential change (*)
        </label>
        {#if form?.error}<p role="alert" class="text-sm text-brand-crimson sm:col-span-2">{form.error}</p>{/if}
      </form>

      <div class="mt-5 flex items-center justify-between gap-2">
        <form
          method="POST"
          action="?/deleteEvent"
          use:enhance={async ({ cancel }) => {
            if (!window.confirm('Delete this event?')) {
              cancel();
              return;
            }
            return async ({ update, result }) => {
              if (result.type === 'success') editEventDialogOpen = false;
              await update();
            };
          }}
        >
          <input type="hidden" name="id" value={editId} />
          <button
            type="submit"
            class="cursor-pointer rounded-lg border border-border-subtle px-3 py-2 text-xs font-medium text-brand-crimson hover:bg-brand-crimson-wash"
          >
            Delete event
          </button>
        </form>
        <div class="flex items-center gap-2">
          <Dialog.Close type="button" class="cursor-pointer rounded-lg border border-border-strong px-4 py-2 text-sm font-semibold text-ink-primary hover:bg-surface-subtle">
            Cancel
          </Dialog.Close>
          <button
            type="submit"
            form="modal-edit-event-form"
            class="cursor-pointer rounded-lg bg-brand-crimson-solid px-4 py-2 text-sm font-semibold text-white hover:opacity-95"
          >
            Update event
          </button>
        </div>
      </div>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>

<Dialog.Root bind:open={addEventDialogOpen}>
  <Dialog.Portal>
    <Dialog.Overlay class="fixed inset-0 z-50 bg-black/50" />
    <Dialog.Content class="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-h-[90dvh] max-w-lg overflow-y-auto -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border-subtle bg-surface-card p-6 text-ink-primary shadow-2xl">
      <div class="flex items-center justify-between gap-3">
        <Dialog.Title class="font-heading text-lg font-bold text-ink-primary">
          Add Event
        </Dialog.Title>
        <Dialog.Close type="button" class="cursor-pointer rounded-lg px-2 py-1 text-xs font-medium text-ink-muted hover:bg-surface-subtle hover:text-ink-primary">
          ✕
        </Dialog.Close>
      </div>

      <form
        method="POST"
        action="?/saveEvent"
        use:enhance={() => {
          isSubmitting = true;
          return async ({ update, result }) => {
            await update();
            isSubmitting = false;
            if (result.type === 'success') {
              addTitle = '';
              addEventDialogOpen = false;
            }
          };
        }}
        class="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2"
      >
        <input type="hidden" name="id" value="" />
        <input type="hidden" name="month" value={derivedAddDate.month} />
        <input type="hidden" name="dateText" value={derivedAddDate.dateText} />
        <label class="block text-sm">
          <span class="font-medium text-ink-primary">Start Date</span>
          <input
            type="date"
            bind:value={addStartDate}
            disabled={addTba}
            required={!addTba}
            onchange={() => {
              if (addEndDate && addEndDate < addStartDate) {
                addEndDate = addStartDate;
              }
            }}
            class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary disabled:opacity-50"
          />
        </label>
        <label class="block text-sm">
          <span class="font-medium text-ink-primary">End Date</span>
          <input
            type="date"
            bind:value={addEndDate}
            min={addStartDate}
            disabled={addTba}
            required={!addTba}
            class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary disabled:opacity-50"
          />
        </label>
        <label class="flex items-center gap-2 text-xs font-medium text-ink-secondary sm:col-span-2">
          <input type="checkbox" bind:checked={addTba} class="h-4 w-4 accent-brand-crimson" />
          TBA (no fixed date)
        </label>
        <label class="block text-sm sm:col-span-2">
          <span class="font-medium text-ink-primary">Category</span>
          <select
            name="category"
            bind:value={addCategory}
            class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary"
          >
            {#each data.categories as cat (cat.id)}
              <option value={cat.id}>{cat.label}</option>
            {/each}
          </select>
        </label>
        <label class="block text-sm sm:col-span-2">
          <span class="font-medium text-ink-primary">Title</span>
          <input
            name="title"
            bind:value={addTitle}
            required
            placeholder="Event title..."
            class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary"
          />
        </label>
        <label class="flex items-center gap-2 text-sm text-ink-primary sm:col-span-2">
          <input
            type="checkbox"
            name="subjectToPresidentialChange"
            bind:checked={addPresidential}
            class="h-4 w-4 accent-brand-crimson"
          />
          Subject to presidential change (*)
        </label>
        {#if form?.error}<p role="alert" class="text-sm text-brand-crimson sm:col-span-2">{form.error}</p>{/if}
        <div class="mt-2 flex justify-end gap-2 sm:col-span-2">
          <Dialog.Close type="button" class="cursor-pointer rounded-lg border border-border-strong px-4 py-2 text-sm font-semibold text-ink-primary hover:bg-surface-subtle">
            Cancel
          </Dialog.Close>
          <button
            type="submit"
            class="cursor-pointer rounded-lg bg-brand-crimson-solid px-4 py-2 text-sm font-semibold text-white hover:opacity-95"
          >
            Add event
          </button>
        </div>
      </form>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>

<Dialog.Root bind:open={dayEventsDialogOpen}>
  <Dialog.Portal>
    <Dialog.Overlay class="fixed inset-0 z-50 bg-black/50" />
    <Dialog.Content class="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border-subtle bg-surface-card p-6 text-ink-primary shadow-2xl">
      <div class="flex items-center justify-between gap-3">
        <Dialog.Title class="font-heading text-base font-bold text-ink-primary">
          {formatIsoDateReadable(selectedDate)}
        </Dialog.Title>
        <Dialog.Close type="button" class="cursor-pointer rounded-lg px-2 py-1 text-xs font-medium text-ink-muted hover:bg-surface-subtle hover:text-ink-primary">
          ✕
        </Dialog.Close>
      </div>
      <div class="mt-4 max-h-72 space-y-2 overflow-y-auto [scrollbar-width:thin]">
        {#each selectedDayEvents as event (event.id)}
          <button
            type="button"
            onclick={() => selectEvent(event)}
            class={`cal-cat-${event.category} flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg border border-border-subtle bg-canvas-paper px-3 py-2.5 text-left text-sm hover:border-brand-crimson`}
          >
            <div class="min-w-0">
              <div class="flex items-center gap-1.5">
                <span aria-hidden="true" class="cal-dot h-2 w-2 shrink-0 rounded-full"></span>
                <span class="text-[11px] font-medium text-ink-muted">{event.dateText}</span>
              </div>
              <p class="mt-0.5 truncate font-medium text-ink-primary">{event.title}</p>
            </div>
            <span class="shrink-0 text-xs font-medium text-brand-crimson">Select</span>
          </button>
        {/each}
      </div>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>

{#if loadedEvent}
  <DirectoryRelationships entityId={'event:' + loadedEvent.id} />
{/if}
