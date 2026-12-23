<script lang="ts">
  import { CALENDAR_CATEGORY_MAP, type CalendarEvent } from '#lib/calendar-types';
  import { formatCalendarDay, type MonthGridModel } from '#lib/calendar';

  let { model, prevModel = null, nextModel = null, label, today, selectedDate, canPrevious = true, canNext = true, onDay, onEvent, onSwipe, weekSpace = $bindable(0) }: {
    model: MonthGridModel;
    prevModel?: MonthGridModel | null;
    nextModel?: MonthGridModel | null;
    label: string;
    today: string;
    selectedDate: string;
    canPrevious?: boolean;
    canNext?: boolean;
    weekSpace?: number;
    onSwipe: (direction: number) => void;
    onDay: (date: string, anchor: HTMLElement) => void;
    onEvent: (event: CalendarEvent, date: string, anchor: HTMLElement) => void;
  } = $props();

  const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const columns = 'grid grid-cols-[repeat(7,minmax(0,1fr))]';

  let gridElement: HTMLElement | undefined = $state();
  let focusedDate = $state('');
  const dates = $derived(model.weeks.flatMap((week) => week.days.map(({ date }) => date)));
  const tabDate = $derived([focusedDate, selectedDate, today, model.month + '-01'].find((date) => dates.includes(date)));
  const arrowSteps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

  function moveDateFocus(event: KeyboardEvent, date: string) {
    const shift = arrowSteps[event.key];
    if (shift === undefined) return;
    event.preventDefault();
    const target = dates[dates.indexOf(date) + shift];
    if (target) gridElement?.querySelector<HTMLElement>('[data-calendar-day="' + target + '"]')?.focus();
  }

  let gesture: { id: number; x: number; y: number; t: number; horizontal: boolean } | undefined;
  let dragX = $state(0);
  let isAnimating = $state(false);
  let swipedMonth = $state('');
  let settleTimer: number | undefined;
  let enterRaf = 0;

  function clearTimers() {
    window.clearTimeout(settleTimer);
    if (enterRaf) cancelAnimationFrame(enterRaf);
    enterRaf = 0;
  }

  $effect(() => () => clearTimers());

  function startSwipe(event: TouchEvent) {
    const touch = event.touches.length === 1 ? event.touches[0] : undefined;
    if (!touch || !window.matchMedia('(max-width: 767px)').matches) {
      gesture = undefined;
      return;
    }
    clearTimers();
    isAnimating = false;
    gesture = { id: touch.identifier, x: touch.clientX, y: touch.clientY, t: performance.now(), horizontal: false };
  }

  $effect(() => {
    const grid = gridElement;
    if (!grid) return;
    grid.addEventListener('touchmove', moveSwipe, { passive: false });
    return () => grid.removeEventListener('touchmove', moveSwipe);
  });

  function moveSwipe(event: TouchEvent) {
    const touch = event.touches[0];
    if (!touch || gesture?.id !== touch.identifier) return;
    const dx = touch.clientX - gesture.x;
    const dy = touch.clientY - gesture.y;
    if (!gesture.horizontal) {
      const ax = Math.abs(dx);
      const ay = Math.abs(dy);
      if (ay > 10 && ay >= ax) {
        gesture = undefined;
        dragX = 0;
        return;
      }
      gesture.horizontal = ax > 8 && ax > 1.2 * ay;
    }
    if (gesture.horizontal) {
      if (event.cancelable) event.preventDefault();
      const blocked = (dx > 0 && !canPrevious) || (dx < 0 && !canNext);
      dragX = blocked ? dx * 0.28 : dx;
    }
  }

  function finishSwipe(direction: -1 | 0 | 1) {
    const width = gridElement?.clientWidth ?? 360;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (direction === 0) {
      isAnimating = !reduceMotion;
      dragX = 0;
      settleTimer = window.setTimeout(() => { isAnimating = false; }, 240);
      return;
    }
    if (reduceMotion) {
      dragX = 0;
      isAnimating = false;
      onSwipe(direction);
      return;
    }
    isAnimating = true;
    dragX = direction === 1 ? -width : width;
    settleTimer = window.setTimeout(() => {
      swipedMonth = (direction === 1 ? nextModel?.month : prevModel?.month) ?? '';
      onSwipe(direction);
      isAnimating = false;
      dragX = 0;
    }, 220);
  }

  function endSwipe(event: TouchEvent) {
    const touch = event.changedTouches[0];
    if (!touch || gesture?.id !== touch.identifier) return;
    const wasHorizontal = gesture.horizontal;
    const dx = touch.clientX - gesture.x;
    const dt = Math.max(1, performance.now() - gesture.t);
    const vx = dx / dt;
    gesture = undefined;
    if (!wasHorizontal) return;

    const width = gridElement?.clientWidth ?? 360;
    const threshold = Math.min(84, width * 0.22);
    if (dx < 0 && canNext && (Math.abs(dx) >= threshold || vx < -0.35)) {
      finishSwipe(1);
    } else if (dx > 0 && canPrevious && (Math.abs(dx) >= threshold || vx > 0.35)) {
      finishSwipe(-1);
    } else {
      finishSwipe(0);
    }
  }

  function cancelSwipe() {
    gesture = undefined;
    finishSwipe(0);
  }
</script>

{#snippet monthPane(paneModel: MonthGridModel, interactive: boolean)}
  <div
    class="calendar-weeks grid h-full flex-1"
    style:grid-template-rows={'repeat(' + paneModel.weeks.length + ', minmax(5.5rem, 1fr))'}
  >
    {#each paneModel.weeks as week (week.days[0]!.date)}
      <div class="relative grid border-b border-border-subtle last:border-b-0">
        <div class={columns}>
          {#each week.days as day (day.date)}
            <button type="button"
              data-calendar-day={interactive ? day.date : undefined}
              tabindex={interactive && day.date === tabDate ? 0 : -1}
              aria-haspopup={interactive ? 'dialog' : undefined}
              onfocus={interactive ? () => focusedDate = day.date : undefined}
              onkeydown={interactive ? (e) => moveDateFocus(e, day.date) : undefined}
              aria-label={formatCalendarDay(day.date)}
              aria-current={interactive && day.date === today ? 'date' : undefined}
              aria-pressed={interactive ? day.date === selectedDate : undefined}
              onclick={interactive ? (e) => onDay(day.date, e.currentTarget) : undefined}
              class="relative flex min-w-0 cursor-pointer items-start justify-center border-r border-border-subtle pt-0.5 last:border-r-0 hover:bg-surface-subtle focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-crimson"
              class:bg-canvas-paper={!day.inMonth}
              class:bg-brand-crimson-wash={interactive && day.date === selectedDate}>
              <span class="grid h-6 min-w-6 place-items-center rounded-full px-1 text-xs font-semibold"
                class:bg-brand-crimson-solid={day.date === today}
                class:ring-1={interactive && day.date === selectedDate}
                class:ring-brand-crimson={interactive && day.date === selectedDate}
                class:text-white={day.date === today}
                class:text-ink-secondary={day.date !== today && !day.inMonth}>{day.day}</span>
            </button>
          {/each}
        </div>

        <div class={columns + ' pointer-events-none absolute inset-x-0 top-7 auto-rows-[1.5rem] px-0.5'}>
          {#each week.visibleSegments as segment (segment.event.id + '/' + segment.anchorDate)}
            <button type="button"
              style:grid-column={(segment.startCol + 1) + ' / ' + (segment.endCol + 2)}
              style:grid-row={segment.lane + 1}
              tabindex={interactive ? 0 : -1}
              aria-haspopup={interactive ? 'dialog' : undefined}
              class:rounded-l-none={segment.continuesBefore}
              class:rounded-r-none={segment.continuesAfter}
              aria-label={'View details for ' + segment.event.title + ' · ' + CALENDAR_CATEGORY_MAP[segment.event.category].label}
              onclick={interactive ? (e) => onEvent(segment.event, segment.anchorDate, e.currentTarget) : undefined}
              data-calendar-event={interactive ? segment.event.id : undefined}
              class={'cal-cat-' + segment.event.category + ' cal-badge pointer-events-auto mx-px my-0 min-h-6 min-w-0 cursor-pointer truncate rounded-sm px-1 text-left text-[10px] font-medium leading-none md:text-xs focus-visible:outline-2 focus-visible:outline-brand-crimson'}>
              {segment.event.title}
            </button>
          {/each}
          {#each week.days as day, col (day.date)}
            {#if day.overflowCount}
              <button type="button"
                tabindex={interactive ? 0 : -1}
                style:grid-column={col + 1}
                style:grid-row={Math.max(0, ...week.visibleSegments.filter((segment) => segment.startCol <= col && segment.endCol >= col).map((segment) => segment.lane + 1)) + 1}
                aria-haspopup={interactive ? 'dialog' : undefined}
                aria-label={day.overflowCount + (day.overflowCount === 1 ? ' more event on ' : ' more events on ') + formatCalendarDay(day.date)}
                onclick={interactive ? (e) => onDay(day.date, e.currentTarget) : undefined}
                class="pointer-events-auto min-w-0 cursor-pointer truncate px-0.5 text-center text-[10px] font-semibold text-ink-secondary hover:underline focus-visible:outline-2 focus-visible:outline-brand-crimson md:text-xs">
                +{day.overflowCount} more
              </button>
            {/if}
          {/each}
        </div>
      </div>
    {/each}
  </div>
{/snippet}

<section bind:this={gridElement} aria-label={label + ' calendar'} ontouchstart={startSwipe}
  ontouchend={endSwipe} ontouchcancel={cancelSwipe} class="calendar-month touch-pan-y flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden overflow-y-auto bg-surface-card">
  <div class={columns + ' sticky top-0 z-10 shrink-0 border-b border-border-subtle bg-surface-card text-center text-xs font-medium text-ink-secondary'}>
    {#each weekdays as weekday (weekday)}
      <span class="py-2"><span aria-hidden="true">{weekday.slice(0, 3)}</span><span class="sr-only">{weekday}</span></span>
    {/each}
  </div>

  <div
    class="relative flex min-h-0 flex-1 flex-col will-change-transform"
    style:transform={dragX !== 0 || isAnimating ? `translate3d(${dragX}px, 0, 0)` : undefined}
    style:transition={isAnimating ? 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)' : 'none'}
  >
    {#if prevModel && (dragX > 0 || isAnimating)}
      <div aria-hidden="true" class="pointer-events-none absolute inset-0 flex -translate-x-full flex-col bg-surface-card">
        {@render monthPane(prevModel, false)}
      </div>
    {/if}

    {#key model.month}
      <div
        class={`flex min-h-0 flex-1 flex-col ${swipedMonth === model.month ? '' : 'calendar-month-enter'}`}
        bind:clientHeight={weekSpace}
      >
        {@render monthPane(model, true)}
      </div>
    {/key}

    {#if nextModel && (dragX < 0 || isAnimating)}
      <div aria-hidden="true" class="pointer-events-none absolute inset-0 flex translate-x-full flex-col bg-surface-card">
        {@render monthPane(nextModel, false)}
      </div>
    {/if}
  </div>
</section>
