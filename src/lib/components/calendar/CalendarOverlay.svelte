<script lang="ts">
  import { Dialog, Popover } from 'bits-ui';
  import type { Snippet } from 'svelte';
  import CalendarIcon from './CalendarIcon.svelte';

  let { open = $bindable(false), mobile, anchor, title, id, returnFocus, children, closeLabel = 'Close' }: {
    open?: boolean;
    mobile: boolean;
    anchor?: HTMLElement;
    title: string;
    id: string;
    returnFocus: () => HTMLElement | undefined;
    children: Snippet;
    closeLabel?: string;
  } = $props();

  const titleClass = 'min-w-0 break-words font-heading text-lg font-bold focus:outline-none';

  function closeFocus(event: Event) {
    event.preventDefault();
    returnFocus()?.focus({ preventScroll: true });
  }
</script>

{#snippet closeButton()}
  <button type="button" aria-label={closeLabel} onclick={() => open = false}
    class="grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-brand-crimson md:size-9">
    <CalendarIcon name="close" />
  </button>
{/snippet}

{#if mobile}
  <Dialog.Root bind:open>
    <Dialog.Portal>
      <Dialog.Overlay class="geary-backdrop fixed inset-0 z-50 bg-black/50" />
      <Dialog.Content aria-labelledby={id} aria-describedby={undefined} onCloseAutoFocus={closeFocus}
        class="calendar-sheet fixed inset-x-0 bottom-0 z-50 flex max-h-[88dvh] flex-col rounded-t-2xl border border-border-strong bg-surface-card px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] text-ink-primary shadow-2xl">
        <div aria-hidden="true" class="mx-auto mb-2 h-1 w-9 shrink-0 rounded-full bg-border-strong"></div>
        <div class="mb-1 flex shrink-0 items-center justify-between gap-3">
          <Dialog.Title {id} tabindex={-1} class={titleClass}>{title}</Dialog.Title>
          {@render closeButton()}
        </div>
        <div class="min-h-0 overflow-y-auto overscroll-contain pb-1">
          {@render children()}
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
{:else}
  <Popover.Root bind:open>
    <Popover.Portal>
      <Popover.Content customAnchor={anchor ?? null} sideOffset={6} collisionPadding={8}
        aria-labelledby={id} onCloseAutoFocus={closeFocus}
        class="geary-popover z-50 max-h-[min(75dvh,var(--bits-popover-content-available-height))] w-[min(23rem,calc(100vw-1rem))] overflow-auto overscroll-contain rounded-xl border border-border-strong bg-surface-card p-4 text-ink-primary shadow-xl">
        <div class="mb-1 flex items-start justify-between gap-3">
          <h3 {id} tabindex="-1" class={titleClass}>{title}</h3>
          {@render closeButton()}
        </div>
        {@render children()}
      </Popover.Content>
    </Popover.Portal>
  </Popover.Root>
{/if}

<style>
  @media (prefers-reduced-motion: no-preference) {
    :global(.calendar-sheet[data-state='open']) { animation: calendar-sheet-in 160ms ease-out; }
    :global(.calendar-sheet[data-state='closed']) { animation: calendar-sheet-in 120ms ease-in reverse; }
    @keyframes calendar-sheet-in {
      from { transform: translateY(1rem); opacity: 0; }
      to { transform: translateY(0); opacity: 1; }
    }
  }
</style>
