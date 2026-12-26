<script lang="ts">
  import { Dialog } from 'bits-ui';
  import type { Snippet } from 'svelte';

  import { destinationIcons } from '#lib/resource-icons';

  let { open = $bindable(false), title, description, origin, returnFocus, children }: {
    open?: boolean;
    title: string;
    description: string;
    origin: 'map' | 'directory' | 'calendar';
    returnFocus?: HTMLElement;
    children?: Snippet;
  } = $props();
</script>

<Dialog.Root bind:open>
  <Dialog.Portal>
    <Dialog.Overlay class="geary-backdrop fixed inset-0 z-50 bg-black/50" />
    <Dialog.Content
      onCloseAutoFocus={(event) => { event.preventDefault(); returnFocus?.focus(); }}
      class="geary-popover fixed left-1/2 top-1/2 z-50 max-h-[90dvh] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto overscroll-contain rounded-2xl border border-border-subtle bg-surface-card p-5 text-ink-primary shadow-2xl sm:p-6"
    >
      <div class="flex items-start justify-between gap-3">
        <Dialog.Title class="min-w-0 font-heading text-lg font-bold">{title}</Dialog.Title>
        <Dialog.Close class="shrink-0 rounded-lg px-3 py-2 text-sm text-ink-secondary hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-brand-crimson">Close</Dialog.Close>
      </div>
      <Dialog.Description class="mt-1 flex items-start gap-2 text-sm text-ink-secondary">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="mt-0.5 h-4 w-4 shrink-0">
          {#if origin === 'calendar'}
            <path d={destinationIcons.calendar} />
          {:else if origin === 'map'}
            <path d={destinationIcons.map} />
          {:else}
            <circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" />
          {/if}
        </svg>
        <span>{description}</span>
      </Dialog.Description>
      {@render children?.()}
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>
