<script lang="ts">
  import { getContext, onMount } from 'svelte';
  import { enhance, type SubmitFunction } from '$app/forms';
  import { page } from '$app/state';
  import { AlertDialog, Dialog } from 'bits-ui';
  import AcademicCalendar from './AcademicCalendar.svelte';
  import DirectoryRelationships from './DirectoryRelationships.svelte';
  import { control, primaryAction, secondaryAction } from './admin/management-styles';
  import { workspaceHeaderActions, type RegisterWorkspaceActions } from './admin/workspace-header';
  import { parseEventDateSpans } from '#lib/calendar';
  import type { CalendarApiResponse, CalendarCategory, CalendarEvent } from '#lib/calendar-types';
  import type { ResourceAction } from '#lib/resource-links';

  const { data, form, sharedHeader = false }: {
    data: CalendarApiResponse & { relationships?: Record<string, ResourceAction[]> };
    form?: Record<string, unknown> | null;
    sharedHeader?: boolean;
  } = $props();

  const registerHeader = getContext<RegisterWorkspaceActions>(workspaceHeaderActions);
  onMount(() => {
    const eventId = page.url.searchParams.get('event');
    const event = eventId ? data.events.find((item) => item.id === eventId) : undefined;
    if (event) openEventEditor(event, '');
    if (!sharedHeader) return;
    return registerHeader(headerStatus);
  });

  const MONTH_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;
  const modal = 'geary-popover fixed left-1/2 top-1/2 z-[60] max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-border-subtle bg-surface-card p-5 text-ink-primary shadow-xl sm:p-6';
  const field = control + ' mt-1 w-full';
  const actionButtons = 'mt-4 flex flex-wrap justify-end gap-2';
  const errorClass = 'rounded-lg bg-brand-crimson-wash px-3 py-2 text-sm text-brand-crimson';

  let metaOpen = $state(false);
  let eventOpen = $state(false);
  let deleteOpen = $state(false);
  let submitting = $state(false);
  let actionError = $state('');
  let focusTarget: HTMLElement | undefined;
  let calendarButton = $state<HTMLButtonElement>();
  let selectedEvent = $state<CalendarEvent | null>(null);
  let metadata = $state<Record<keyof CalendarApiResponse['meta'], string>>({
    academicYear: '', sourceLabel: '', sourceUrl: '', presidentialNote: '',
  });

  function eventDates(event: CalendarEvent | null, date: string) {
    if (!event) return { start: date, end: date, tba: false };
    const { spans, tba } = parseEventDateSpans(event);
    return {
      start: spans[0]?.start ?? event.month + '-01',
      end: spans.at(-1)?.end ?? event.month + '-01',
      tba,
    };
  }

  function eventFields(event: CalendarEvent | null, date: string) {
    return {
      ...eventDates(event, date),
      title: event?.title ?? '',
      category: event?.category ?? 'undergraduate' as CalendarCategory,
      lifecycle: event?.lifecycle ?? 'active',
      presidential: Boolean(event?.subjectToPresidentialChange),
    };
  }

  let draft = $state(eventFields(null, ''));
  let originalDraft = $state(eventFields(null, ''));

  function datePayload() {
    if (selectedEvent && draft.start === originalDraft.start && draft.end === originalDraft.end && draft.tba === originalDraft.tba) {
      return { month: selectedEvent.month, dateText: selectedEvent.dateText };
    }
    const month = draft.start.slice(0, 7);
    if (draft.tba || !draft.start) return { month, dateText: 'TBA' };
    const day = Number(draft.start.slice(8, 10));
    if (!draft.end || draft.end <= draft.start) return { month, dateText: String(day) };
    const endDay = Number(draft.end.slice(8, 10));
    const endMonth = draft.end.slice(0, 7) === month ? '' : MONTH_ABBR[Number(draft.end.slice(5, 7)) - 1] + ' ';
    return { month, dateText: `${day} to ${endMonth}${endDay}` };
  }

  const dates = $derived(datePayload());
  const dirty = $derived(
    (metaOpen && Object.keys(metadata).some((key) => metadata[key as keyof typeof metadata] !== data.meta[key as keyof typeof metadata])) ||
    (eventOpen && Object.keys(draft).some((key) => draft[key as keyof typeof draft] !== originalDraft[key as keyof typeof draft])),
  );

  function prepare(trigger?: HTMLElement) {
    focusTarget = trigger;
    actionError = '';
  }

  function openMetadata(trigger: HTMLElement) {
    prepare(trigger);
    metadata = {
      academicYear: data.meta.academicYear,
      sourceLabel: data.meta.sourceLabel,
      sourceUrl: data.meta.sourceUrl,
      presidentialNote: data.meta.presidentialNote,
    };
    metaOpen = true;
  }

  function openEventEditor(event: CalendarEvent | null, date: string, trigger?: HTMLElement) {
    prepare(trigger);
    selectedEvent = event;
    originalDraft = eventFields(event, date);
    draft = eventFields(event, date);
    eventOpen = true;
  }

  function openDelete(event: CalendarEvent, trigger?: HTMLElement) {
    prepare(trigger);
    selectedEvent = event;
    deleteOpen = true;
  }

  function restoreFocus(event: Event) {
    const target = focusTarget?.isConnected ? focusTarget : calendarButton;
    if (!target?.isConnected) return;
    event.preventDefault();
    target.focus({ preventScroll: true });
  }

  function submission(close: () => void, validate?: () => boolean): SubmitFunction {
    return ({ cancel }) => {
      if (submitting || (validate && !validate())) {
        cancel();
        return;
      }
      actionError = '';
      submitting = true;
      return async ({ result, update }) => {
        try {
          await update({ reset: false });
          if (result.type === 'success') close();
          if (result.type === 'failure') actionError = String(result.data?.error ?? 'Unable to save changes.');
        } finally {
          submitting = false;
        }
      };
    };
  }
</script>

{#snippet headerStatus()}
  <div class="flex flex-wrap items-center gap-1.5 text-xs sm:gap-2">
    <span class="whitespace-nowrap rounded-full bg-surface-subtle px-2 py-1 font-medium text-ink-secondary sm:px-2.5">{data.events.length} events</span>
    <span role="status" class={`inline-flex items-center gap-1.5 rounded-full border px-2 py-1 font-medium sm:px-2.5 ${dirty
      ? 'border-brand-crimson/30 bg-brand-crimson-wash text-brand-crimson'
      : 'border-border-subtle bg-canvas-paper text-ink-secondary'}`}>
      <span aria-hidden="true" class={`size-1.5 shrink-0 rounded-full ${submitting ? 'bg-brand-gold motion-safe:animate-pulse'
        : dirty ? 'bg-brand-crimson' : 'bg-emerald-600 [.dark_&]:bg-emerald-400'}`}></span>
      {submitting ? 'Saving…' : dirty ? 'Unsaved changes' : form?.deletedEvent ? 'Event deleted' : 'Saved'}
    </span>
  </div>
{/snippet}

{#snippet editCalendarButton()}
  <button type="button" bind:this={calendarButton} class={secondaryAction + ' shrink-0 whitespace-nowrap px-3'} onclick={(event) => openMetadata(event.currentTarget)}>Edit calendar</button>
{/snippet}

{#if !sharedHeader}
  <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
    {@render headerStatus()}
  </div>
{/if}

<div class={sharedHeader ? 'min-h-0 min-w-0 flex-1' : 'h-[75dvh] min-h-96 min-w-0'}>
  <AcademicCalendar meta={data.meta} events={data.events} relationships={data.relationships}
    headerAction={editCalendarButton}
    onAdd={(date, trigger) => openEventEditor(null, date, trigger)}
    onEdit={(event, trigger) => openEventEditor(event, '', trigger)}
    onDelete={openDelete} />
</div>

<Dialog.Root bind:open={metaOpen}>
  <Dialog.Portal>
    <Dialog.Overlay class="fixed inset-0 z-[59] bg-black/50" />
    <Dialog.Content class={modal} aria-describedby={undefined} onCloseAutoFocus={restoreFocus}>
      <Dialog.Title class="font-heading text-lg font-bold">Edit calendar</Dialog.Title>
      <form method="POST" action="?/saveMeta" class="mt-4 grid gap-3.5"
        use:enhance={submission(() => (metaOpen = false), () =>
          metadata.academicYear === data.meta.academicYear || window.confirm(
            'Changing the academic year keeps existing events in their original cycle. Previous cycle deadlines will stop appearing as upcoming on guides. Continue?',
          ),
        )}>
        <label class="block text-sm font-medium">Academic Year
          <input name="academicYear" bind:value={metadata.academicYear} required class={field} />
        </label>
        <label class="block text-sm font-medium">Source Label (optional)
          <input name="sourceLabel" bind:value={metadata.sourceLabel} class={field} />
        </label>
        <label class="block text-sm font-medium">Source URL (optional)
          <input name="sourceUrl" type="url" bind:value={metadata.sourceUrl} class={field} />
        </label>
        <label class="block text-sm font-medium">Presidential Note
          <input name="presidentialNote" bind:value={metadata.presidentialNote} required class={field} />
        </label>
        {#if actionError}<p role="alert" class={errorClass}>{actionError}</p>{/if}
        <div class={actionButtons}>
          <Dialog.Close type="button" class={secondaryAction} disabled={submitting}>Cancel</Dialog.Close>
          <button type="submit" class={primaryAction} disabled={submitting}>Save metadata</button>
        </div>
      </form>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>

<Dialog.Root bind:open={eventOpen}>
  <Dialog.Portal>
    <Dialog.Overlay class="fixed inset-0 z-[59] bg-black/50" />
    <Dialog.Content class={modal} aria-describedby={undefined} onCloseAutoFocus={restoreFocus}>
      <Dialog.Title class="font-heading text-lg font-bold">{selectedEvent ? 'Edit event' : 'Add event'}</Dialog.Title>
      <form method="POST" action="?/saveEvent" use:enhance={submission(() => (eventOpen = false))} class="mt-4 grid gap-3.5 sm:grid-cols-2">
        <input type="hidden" name="id" value={selectedEvent?.id ?? ''} />
        <input type="hidden" name="month" value={dates.month} />
        <input type="hidden" name="dateText" value={dates.dateText} />
        <label class="block text-sm font-medium sm:col-span-2">Title
          <input name="title" bind:value={draft.title} required class={field} />
        </label>
        <label class="block text-sm font-medium">Start Date
          <input type="date" bind:value={draft.start} disabled={draft.tba} required={!draft.tba} class={field + ' disabled:opacity-50'}
            onchange={() => { if (draft.end < draft.start) draft.end = draft.start; }} />
        </label>
        <label class="block text-sm font-medium">End Date
          <input type="date" bind:value={draft.end} min={draft.start} disabled={draft.tba} required={!draft.tba} class={field + ' disabled:opacity-50'} />
        </label>
        <label class="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" bind:checked={draft.tba} class="size-4 accent-brand-crimson" />
          TBA (no fixed date)
        </label>
        <label class="block text-sm font-medium">Category
          <select name="category" bind:value={draft.category} class={field}>
            {#each data.categories as cat (cat.id)}<option value={cat.id}>{cat.label}</option>{/each}
          </select>
        </label>
        {#if selectedEvent}
          <label class="block text-sm font-medium">Event status
            <select name="lifecycle" bind:value={draft.lifecycle} class={field}>
              <option value="active">Active</option>
              <option value="cancelled">Cancelled</option>
              <option value="archived">Archived</option>
            </select>
          </label>
        {/if}
        <label class="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" name="subjectToPresidentialChange" bind:checked={draft.presidential} class="size-4 accent-brand-crimson" />
          Subject to presidential change (*)
        </label>
        {#if actionError}<p role="alert" class={errorClass + ' sm:col-span-2'}>{actionError}</p>{/if}
        <div class={actionButtons + ' sm:col-span-2'}>
          <Dialog.Close type="button" class={secondaryAction} disabled={submitting}>Cancel</Dialog.Close>
          <button type="submit" class={primaryAction} disabled={submitting}>{selectedEvent ? 'Update event' : 'Add event'}</button>
        </div>
      </form>
      {#if selectedEvent}
        <p class="mt-4 text-sm text-ink-secondary">
          Last verified {selectedEvent.lastVerifiedAt?.slice(0, 10) ?? 'not recorded'}.
          <a class="font-medium text-brand-crimson hover:underline" href={'/admin/review/calendar_event/' + encodeURIComponent(selectedEvent.id)}>Manage verification</a>
        </p>
        <div class="mt-4">
          {#key selectedEvent.id}
            <DirectoryRelationships entityId={'event:' + selectedEvent.id} />
          {/key}
        </div>
      {/if}
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>

<AlertDialog.Root bind:open={deleteOpen}>
  <AlertDialog.Portal>
    <AlertDialog.Overlay class="fixed inset-0 z-[59] bg-black/50" />
    <AlertDialog.Content class={modal} onCloseAutoFocus={restoreFocus}>
      <AlertDialog.Title class="font-heading text-lg font-bold">Delete event?</AlertDialog.Title>
      <AlertDialog.Description class="mt-2 text-sm text-ink-secondary break-words">
        “{selectedEvent?.title}” will be removed from the academic calendar.
      </AlertDialog.Description>
      <form method="POST" action="?/deleteEvent" use:enhance={submission(() => (deleteOpen = false))}>
        <input type="hidden" name="id" value={selectedEvent?.id ?? ''} />
        {#if actionError}<p role="alert" class={errorClass + ' mt-3'}>{actionError}</p>{/if}
        <div class={actionButtons}>
          <AlertDialog.Cancel class={secondaryAction} disabled={submitting}>Cancel</AlertDialog.Cancel>
          <button type="submit" class={primaryAction} disabled={submitting}>Delete event</button>
        </div>
      </form>
    </AlertDialog.Content>
  </AlertDialog.Portal>
</AlertDialog.Root>
