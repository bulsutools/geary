<script lang="ts">
  import { replaceState } from '$app/navigation';
  import { page } from '$app/state';
  import { Select } from 'bits-ui';
  import { onMount, tick, untrack, type Snippet } from 'svelte';
  import { fade, slide } from 'svelte/transition';
  import { ACADEMIC_CALENDAR_META, type CalendarCategory, type CalendarEvent } from '#lib/calendar-types';
  import { CALENDAR_WORKSPACE_WEEKS, buildMonthGrid, buildMonthSchedule, calendarMonths, filterCalendarEvents, getDefaultCalendarMonth, getTodayIso, parseEventDateSpans } from '#lib/calendar';
  import { bindSearchShortcut } from '#lib/search-shortcut';
  import CalendarCategories from './calendar/CalendarCategories.svelte';
  import CalendarContext from './calendar/CalendarContext.svelte';
  import CalendarIcon from './calendar/CalendarIcon.svelte';
  import CalendarMiniCalendar from './calendar/CalendarMiniCalendar.svelte';
  import CalendarMonthGrid from './calendar/CalendarMonthGrid.svelte';
  import CalendarOverlay from './calendar/CalendarOverlay.svelte';
  import CalendarSchedule from './calendar/CalendarSchedule.svelte';
  import CalendarSearch from './calendar/CalendarSearch.svelte';

  import type { ResourceAction } from '#lib/resource-links';
  import type { PublicVerificationChip } from '#lib/freshness';
  import VerificationChip from '#lib/components/VerificationChip.svelte';

  const { events, meta, relationships = {}, turnstileSiteKey, reliabilityChip = null, onAdd, onEdit, onDelete, headerAction }: {
    events: readonly CalendarEvent[];
    relationships?: Record<string, ResourceAction[]>;
    turnstileSiteKey?: string;
    reliabilityChip?: PublicVerificationChip | null;
    meta: typeof ACADEMIC_CALENDAR_META;
    onAdd?: (date: string, trigger?: HTMLElement) => void;
    onEdit?: (event: CalendarEvent, trigger?: HTMLElement) => void;
    onDelete?: (event: CalendarEvent, trigger?: HTMLElement) => void;
    headerAction?: Snippet;
  } = $props();

  const buttonClass = 'inline-flex h-11 min-w-11 md:h-10 md:min-w-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border-subtle px-2.5 text-sm font-medium hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-brand-crimson disabled:cursor-default disabled:opacity-50';
  const today = getTodayIso();
  const months = $derived(calendarMonths(events));
  let activeMonth = $state(untrack(() => months.find((item) => item.month === page.url.searchParams.get('month'))?.month ?? getDefaultCalendarMonth(new Date(), months)));
  let selectedDate = $state('');
  let query = $state('');
  let searchInput = $state<HTMLInputElement | null>(null);
  let searchButton = $state<HTMLButtonElement>();
  let searchOpen = $state(false);
  let todayButton = $state<HTMLButtonElement>();
  let selectedCategories = $state<CalendarCategory[]>(untrack(() => onEdit ? [] : ['all', 'undergraduate', 'holiday']));
  let mobile = $state(false);
  let reducedMotion = $state(false);
  let filterButton = $state<HTMLButtonElement>();

  onMount(() => {
    const media = window.matchMedia('(max-width: 767px)');
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => {
      mobile = media.matches;
      reducedMotion = motion.matches;
    };
    update();
    media.addEventListener('change', update);
    motion.addEventListener('change', update);
    return () => {
      media.removeEventListener('change', update);
      motion.removeEventListener('change', update);
    };
  });
  let filtersOpen = $state(false);
  let monthStripOpen = $state(false);
  let view = $state<'month' | 'schedule'>('month');
  let undated = $state(false);
  let contextOpen = $state(false);
  let eventDetails = $state<CalendarEvent | null>(null);
  let anchor = $state<HTMLElement>();
  let workspace = $state<HTMLElement>();
  let weekSpace = $state(0);
  let handledLocation = '';

  const monthIndex = $derived(months.findIndex((item) => item.month === activeMonth));
  const monthLabel = $derived(months[monthIndex]?.label ?? activeMonth);
  const todayDayNum = $derived(today.slice(8, 10).replace(/^0/, ''));
  const mobileMonthItems = $derived.by(() => {
    const out: Array<{ kind: 'year'; key: string; label: string } | { kind: 'month'; key: string; month: string; shortLabel: string; label: string }> = [];
    let prevYear = '';
    for (const item of months) {
      const [monthName = item.label, year = ''] = item.label.split(' ');
      if (year && prevYear && year !== prevYear) {
        out.push({ kind: 'year', key: `year-${year}`, label: year });
      }
      prevYear = year;
      out.push({
        kind: 'month',
        key: item.month,
        month: item.month,
        shortLabel: monthName.slice(0, 3).toLowerCase(),
        label: item.label,
      });
    }
    return out;
  });
  const filteredEvents = $derived(filterCalendarEvents(events, query, selectedCategories));
  const eventCapacity = $derived(weekSpace ? Math.max(1, Math.floor((weekSpace / CALENDAR_WORKSPACE_WEEKS - 28) / 24) - 1) : 2);
  const grid = $derived(buildMonthGrid(activeMonth, filteredEvents, eventCapacity, CALENDAR_WORKSPACE_WEEKS));
  const prevGrid = $derived(monthIndex > 0 ? buildMonthGrid(months[monthIndex - 1]!.month, filteredEvents, eventCapacity, CALENDAR_WORKSPACE_WEEKS) : null);
  const nextGrid = $derived(monthIndex >= 0 && monthIndex < months.length - 1 ? buildMonthGrid(months[monthIndex + 1]!.month, filteredEvents, eventCapacity, CALENDAR_WORKSPACE_WEEKS) : null);
  const schedule = $derived(buildMonthSchedule(activeMonth, filteredEvents));
  const dayEvents = $derived(undated ? grid.tbaEvents : grid.eventsByDate[selectedDate] ?? []);

  $effect(() => bindSearchShortcut(() => { if (!contextOpen && !filtersOpen) void expandSearch(); }));
  $effect(() => {
    const id = page.url.searchParams.get('event') ?? '';
    const month = page.url.searchParams.get('month') ?? '';
    const location = month + '/' + id;
    if (location === handledLocation) return;
    handledLocation = location;
    untrack(() => {
      if (months.some((item) => item.month === month)) activeMonth = month;
      const event = events.find((item) => item.id === id);
      if (!event) return;
      query = '';
      if (selectedCategories.length && !selectedCategories.includes(event.category)) {
        selectedCategories = [...selectedCategories, event.category];
      }
      void revealEvent(event);
    });
  });

  function navigate(month: string, eventId = '') {
    if (!months.some((item) => item.month === month)) return;
    activeMonth = month;
    const url = new URL(window.location.href);
    url.searchParams.set('month', month);
    if (eventId) url.searchParams.set('event', eventId);
    else url.searchParams.delete('event');
    handledLocation = month + '/' + eventId;
    replaceState(url, page.state);
  }

  function stepMonth(delta: number) {
    const month = months[monthIndex + delta]?.month;
    if (month) navigate(month);
  }

  function goToToday() {
    const month = getDefaultCalendarMonth(new Date(), months);
    navigate(month);
    selectedDate = today.startsWith(month) ? today : '';
  }

  function openDay(date: string, trigger: HTMLElement) {
    undated = !date;
    selectedDate = date;
    anchor = trigger;
    eventDetails = null;
    contextOpen = true;
  }

  function openEvent(event: CalendarEvent, date: string, trigger?: HTMLElement) {
    undated = false;
    selectedDate = date;
    anchor = trigger ?? todayButton;
    eventDetails = event;
    contextOpen = true;
  }

  async function revealEvent(event: CalendarEvent, fromSearch = false) {
    const { spans } = parseEventDateSpans(event);
    const date = spans[0]?.start ?? '';
    const month = date.slice(0, 7);
    navigate(months.some((item) => item.month === month) ? month : event.month, event.id);
    if (fromSearch) searchOpen = false;
    await tick();
    const eventElement = workspace?.querySelector<HTMLElement>('[data-calendar-event="' + CSS.escape(event.id) + '"]');
    const dateElement = workspace?.querySelector<HTMLElement>('[data-calendar-day="' + date + '"]');
    openEvent(event, date, eventElement ?? dateElement ?? todayButton);
  }

  async function expandSearch() {
    searchOpen = true;
    await tick();
    searchInput?.focus();
  }

  function closeSearch() {
    searchOpen = false;
    void tick().then(() => searchButton?.focus());
  }
</script>

<svelte:window onkeydown={(e) => { if (e.key === 'Escape' && searchOpen && !contextOpen && !filtersOpen) closeSearch(); }} />

<div class="flex h-full min-h-0 flex-col">
  {#if reliabilityChip}
    <div class="shrink-0 border-b border-border-subtle px-3 py-2">
      <VerificationChip chip={reliabilityChip} />
    </div>
  {/if}
<section bind:this={workspace} data-calendar-workspace-ready={Boolean(workspace)} aria-label="BulSU Academic Calendar events" class="flex min-h-0 flex-1">
    <aside id="calendar-sidebar" aria-label="Calendar sidebar" class="hidden w-64 shrink-0 flex-col border-r border-border-subtle md:flex">
      <div class="min-h-0 space-y-4 overflow-y-auto p-3">
        <CalendarMiniCalendar month={activeMonth} label={monthLabel} {today} {selectedDate}
          canPrevious={monthIndex > 0} canNext={monthIndex < months.length - 1} step={stepMonth} onDay={(date) => {
            selectedDate = date;
          }} />
        <div class="border-t border-border-subtle pt-3">
          <p class="mb-1 text-sm font-semibold">Categories</p>
          <CalendarCategories bind:selected={selectedCategories} />
        </div>
        {#if meta.sourceLabel || meta.sourceUrl}
        <div class="border-t border-border-subtle pt-3">
          <p class="text-sm font-semibold">Source</p>
          <p class="mt-1 text-xs leading-relaxed text-ink-secondary">
            {#if meta.sourceUrl}
              <a
                href={meta.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                class="text-brand-crimson hover:underline underline-offset-2"
              >
                {meta.sourceLabel || meta.sourceUrl}
              </a>
            {:else}
              {meta.sourceLabel}
            {/if}
          </p>
        </div>
        {/if}
      </div>
    </aside>

  <div class="flex min-h-0 min-w-0 flex-1 flex-col">
    {#if searchOpen}
      <div
        role="search"
        aria-label="Search calendar"
        in:fade={{ duration: reducedMotion ? 0 : 150 }}
        class="flex shrink-0 items-center gap-2 border-b border-border-subtle px-2 py-1.5 md:gap-3 md:px-4"
      >
        <button
          type="button"
          onclick={closeSearch}
          aria-label="Back to calendar controls"
          class={buttonClass}
        >
          <CalendarIcon name="previous" />
        </button>
        <span class="hidden shrink-0 text-base font-medium text-ink-primary sm:inline">Search</span>
        <div id="calendar-search" class="min-w-0 flex-1 md:max-w-xl">
          <CalendarSearch bind:query bind:input={searchInput} results={filteredEvents} onSelect={(event) => { void revealEvent(event, true); }} />
        </div>
      </div>
    {:else}
    <!-- Mobile Google Calendar-style single-row header -->
    <div role="group" aria-label="Calendar controls" class="flex shrink-0 items-center justify-between gap-1.5 border-b border-border-subtle px-2 py-1.5 md:hidden">
      <button
        type="button"
        aria-expanded={monthStripOpen}
        aria-controls="calendar-month-strip"
        onclick={() => (monthStripOpen = !monthStripOpen)}
        class="inline-flex min-w-0 flex-1 cursor-pointer items-center gap-1 rounded-lg px-1.5 py-2 text-left font-heading text-lg font-bold text-ink-primary hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-brand-crimson"
      >
        <span class="truncate">{monthLabel}</span>
        <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" class={`h-4 w-4 shrink-0 text-ink-secondary transition-transform ${monthStripOpen ? 'rotate-180' : ''}`}>
          <path stroke-linecap="round" stroke-linejoin="round" d="m4 6 4 4 4-4" />
        </svg>
      </button>

      <div class="flex shrink-0 items-center gap-1">
        <button type="button"
          aria-label={query.trim() ? 'Search calendar, search active' : 'Search calendar'}
          aria-expanded={searchOpen} aria-controls="calendar-search"
          onclick={() => void expandSearch()} class={buttonClass}><CalendarIcon name="search" /></button>
        <button type="button" onclick={goToToday} aria-label="Go to today"
          class="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border-subtle hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-brand-crimson">
          <span class="grid h-6 w-6 place-items-center rounded border border-current text-[11px] font-bold leading-none">{todayDayNum}</span>
        </button>
        <button bind:this={filterButton} type="button" class={buttonClass}
          aria-haspopup="dialog" aria-expanded={filtersOpen} onclick={() => filtersOpen = !filtersOpen}
          aria-label={'Filters' + (selectedCategories.length ? ' ' + selectedCategories.length + ' active' : '')}>
          <CalendarIcon name="filters" />
          {#if selectedCategories.length}<span class="font-semibold text-brand-crimson">{selectedCategories.length}</span>{/if}
        </button>
      </div>
    </div>

    {#if monthStripOpen}
      <div
        id="calendar-month-strip"
        role="group"
        aria-label="Jump to month"
        transition:slide={{ duration: reducedMotion ? 0 : 180 }}
        class="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-border-subtle bg-canvas-paper px-2 py-2 [scrollbar-width:none] md:hidden [&::-webkit-scrollbar]:hidden"
      >
        {#each mobileMonthItems as item (item.key)}
          {#if item.kind === 'year'}
            <span class="shrink-0 px-1.5 text-xs font-semibold text-ink-secondary">{item.label}</span>
          {:else}
            <button
              type="button"
              aria-label={item.label}
              aria-pressed={item.month === activeMonth}
              onclick={() => navigate(item.month)}
              class={`shrink-0 cursor-pointer rounded-full px-3 py-1 text-xs font-medium capitalize transition-colors focus-visible:outline-2 focus-visible:outline-brand-crimson ${
                item.month === activeMonth
                  ? 'bg-brand-crimson-solid text-white'
                  : 'bg-surface-card text-ink-primary hover:bg-surface-subtle'
              }`}
            >
              {item.shortLabel}
            </button>
          {/if}
        {/each}
      </div>
    {/if}

    <!-- Desktop controls bar -->
    <div role="group" aria-label="Calendar controls" class="hidden shrink-0 flex-wrap items-center gap-1.5 border-b border-border-subtle px-4 py-1.5 md:flex">
      <button bind:this={todayButton} type="button" onclick={goToToday} class={buttonClass}>Today</button>
      <button type="button" aria-label="Previous month" disabled={monthIndex <= 0}
        onclick={() => stepMonth(-1)} class={buttonClass}><CalendarIcon name="previous" /></button>
      <button type="button" aria-label="Next month" disabled={monthIndex >= months.length - 1}
        onclick={() => stepMonth(1)} class={buttonClass}><CalendarIcon name="next" /></button>
      <h2 aria-live="polite" class="min-w-0 font-heading text-xl font-bold">
        <span class="block truncate px-2">{monthLabel}</span>
      </h2>

      <div class="ml-auto flex items-center gap-1.5">
        <button bind:this={searchButton} type="button"
          aria-label={query.trim() ? 'Search calendar, search active' : 'Search calendar'}
          aria-expanded={searchOpen} aria-controls="calendar-search"
          onclick={() => void expandSearch()} class={buttonClass}><CalendarIcon name="search" /></button>
        <Select.Root type="single" bind:value={view}>
          <Select.Trigger aria-label="Calendar view" class={buttonClass + ' w-28 justify-between'}>
            {view === 'month' ? 'Month' : 'Schedule'}
            <CalendarIcon name="down" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Content sideOffset={6} align="end"
              class="geary-popover z-50 min-w-[var(--bits-select-anchor-width)] rounded-xl border border-border-subtle bg-surface-card p-1.5 shadow-lg">
              <Select.Item value="month" label="Month" class="flex min-h-10 cursor-pointer items-center rounded-lg px-3 text-sm text-ink-primary data-highlighted:bg-surface-subtle data-selected:font-semibold">Month</Select.Item>
              <Select.Item value="schedule" label="Schedule" class="flex min-h-10 cursor-pointer items-center rounded-lg px-3 text-sm text-ink-primary data-highlighted:bg-surface-subtle data-selected:font-semibold">Schedule</Select.Item>
            </Select.Content>
          </Select.Portal>
        </Select.Root>
        {#if page.data.adminUser && !onEdit}
          <a href="/admin/calendar" class={buttonClass}>
            <span>Admin</span>
            <span aria-hidden="true">↗</span>
          </a>
        {/if}
        {#if headerAction}
          {@render headerAction()}
        {/if}
      </div>
    </div>
    {/if}

    {#if view === 'month'}
      <div class="flex min-h-0 min-w-0 flex-1 flex-col pb-2 md:pb-0">
        <CalendarMonthGrid
          bind:weekSpace
          model={grid}
          prevModel={prevGrid}
          nextModel={nextGrid}
          label={monthLabel}
          {today}
          {selectedDate}
          canPrevious={monthIndex > 0}
          canNext={monthIndex < months.length - 1}
          onDay={openDay}
          onEvent={openEvent}
          onSwipe={stepMonth}
        />
        {#if grid.tbaEvents.length}
          <div class="h-10 shrink-0 bg-surface-card">
            <button type="button" aria-haspopup="dialog" onclick={(e) => openDay('', e.currentTarget)}
              class="h-10 w-full cursor-pointer border-t border-border-subtle bg-surface-card px-3 text-left text-xs font-medium text-brand-crimson hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-brand-crimson">
              Dates to be announced ({grid.tbaEvents.length})
            </button>
          </div>
        {:else if !schedule.length}
          <div class="h-10 shrink-0 bg-surface-card">
            <p role="status" class="flex h-10 items-center border-t border-border-subtle px-3 text-xs text-ink-secondary">No matching events in {monthLabel}.</p>
          </div>
        {/if}
      </div>
    {:else}
      <CalendarSchedule groups={schedule} label={monthLabel} {today} {selectedDate} onEvent={openEvent} onDay={onAdd ? openDay : undefined} />
    {/if}
  </div>
</section>
</div>

<CalendarContext {relationships} {turnstileSiteKey} {mobile} bind:open={contextOpen} bind:event={eventDetails} {anchor}
  returnFocus={() => anchor?.isConnected ? anchor : todayButton}
  date={selectedDate} events={dayEvents}
  presidentialNote={meta.presidentialNote} {onAdd} {onEdit} {onDelete} />

<CalendarOverlay bind:open={filtersOpen} {mobile} anchor={filterButton} title="Calendar filters"
  id="calendar-filter-title" returnFocus={() => filterButton}>
  <CalendarCategories bind:selected={selectedCategories} />
</CalendarOverlay>
