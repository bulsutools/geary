<script lang="ts">
  import { Dialog } from 'bits-ui';
  import type { Snippet } from 'svelte';
  import type { ResourceAction } from '#lib/resource-links';

  const destinationIcons: Record<ResourceAction['destination'], string> = {
    guide: 'M12 7v14 M3 18V5a2 2 0 0 1 2-2h2a5 5 0 0 1 5 4 5 5 0 0 1 5-4h2a2 2 0 0 1 2 2v13a1 1 0 0 1-1 1h-3a5 5 0 0 0-5 2 5 5 0 0 0-5-2H4a1 1 0 0 1-1-1Z',
    document: 'M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z M14 2v4a2 2 0 0 0 2 2h4 M9 13h6 M9 17h6',
    directory: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M22 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75',
    map: 'M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
    calendar: 'M4 5h16v16H4z M8 3v4 M16 3v4 M4 10h16',
  };

  let { open = $bindable(false), title, description, actions = [], origin, returnFocus, children }: {
    open?: boolean;
    title: string;
    description: string;
    actions?: readonly ResourceAction[];
    origin: 'map' | 'directory' | 'calendar';
    returnFocus?: HTMLElement;
    children?: Snippet;
  } = $props();
</script>

<Dialog.Root bind:open>
  <Dialog.Portal>
    <Dialog.Overlay class="geary-popover fixed inset-0 z-50 bg-black/50" />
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
          {:else}
            <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" />
          {/if}
        </svg>
        <span>{description}</span>
      </Dialog.Description>
      {@render children?.()}
      {#if actions.length}
        <ul class="mt-4 divide-y divide-border-subtle overflow-hidden rounded-lg border border-border-subtle">
          {#each actions as action (action.href)}
            <li>
              <a
                href={action.href}
                data-umami-event="cross-feature-navigation"
                data-umami-event-origin={origin}
                data-umami-event-destination={action.destination}
                class="flex min-h-11 items-center justify-between gap-3 px-3 py-2 text-sm font-medium text-ink-primary hover:bg-surface-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-crimson"
              >
                <span class="flex min-w-0 items-center gap-2">
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4 shrink-0 text-ink-secondary"><path d={destinationIcons[action.destination]} /></svg>
                  <span>{action.label}</span>
                </span>
                <span aria-hidden="true" class="shrink-0 text-ink-secondary">›</span>
              </a>
            </li>
          {/each}
        </ul>
      {/if}
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>
