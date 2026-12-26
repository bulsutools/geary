<script lang="ts">
  import { enhance } from '$app/forms';
  import { Button, Popover } from 'bits-ui';

  let {
    label,
    editHref,
    editLabel = 'Edit',
    action,
    fields = {},
    actionLabel = 'Delete',
    confirmation,
  }: {
    label: string;
    editHref?: string;
    editLabel?: string;
    action?: string;
    fields?: Record<string, string | number>;
    actionLabel?: string;
    confirmation?: string;
  } = $props();
  let open = $state(false);
</script>

<Popover.Root bind:open>
  <Popover.Trigger aria-label={`Actions for ${label}`} class="inline-flex size-11 cursor-pointer items-center justify-center rounded-lg text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary">
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" class="size-5"><circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" /></svg>
  </Popover.Trigger>
  <Popover.Portal>
    <Popover.Content aria-label={`Actions for ${label}`} align="end" sideOffset={4} class="geary-popover z-50 min-w-36 rounded-lg border border-border-subtle bg-surface-card p-1.5 text-left shadow-lg">
      {#if editHref}
        <a href={editHref} onclick={() => (open = false)} class="flex min-h-11 items-center rounded-md px-3 text-sm font-medium text-ink-primary hover:bg-surface-subtle">{editLabel}</a>
      {/if}
      {#if action}
        <form
          method="POST"
          {action}
          use:enhance={({ cancel }) => {
            if (confirmation && !window.confirm(confirmation)) {
              cancel();
              return;
            }
            return async ({ update }) => {
              await update();
              open = false;
            };
          }}
        >
          {#each Object.entries(fields) as [name, value] (name)}
            <input type="hidden" {name} {value} />
          {/each}
          <Button.Root type="submit" class="min-h-11 w-full cursor-pointer rounded-md px-3 text-left text-sm font-medium text-brand-crimson hover:bg-brand-crimson-wash">{actionLabel}</Button.Root>
        </form>
      {/if}
    </Popover.Content>
  </Popover.Portal>
</Popover.Root>
