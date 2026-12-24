<script lang="ts">
  import { Dialog } from 'bits-ui';
  import VerificationChip from '#lib/components/VerificationChip.svelte';
  import type { PublicVerificationChip } from '#lib/freshness';

  interface Props {
    lastVerifiedAt?: string | null;
    verifiedBy?: string | null;
    chip: PublicVerificationChip;
    formattedDate?: string;
    class?: string;
  }

  const { lastVerifiedAt = null, verifiedBy = null, chip, formattedDate, class: className = '' }: Props = $props();

  let open = $state(false);
  const verifiedDate = $derived(lastVerifiedAt ? lastVerifiedAt.slice(0, 10) : null);
</script>

<div class={`flex min-w-0 flex-wrap items-center gap-2 ${className}`}>
  {#if verifiedDate}
    <span class="inline-flex min-w-0 items-center rounded-full bg-surface-subtle px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
      Last verified {verifiedDate}
    </span>
  {/if}

  {#if chip.kind === 'verified'}
    <button
      type="button"
      onclick={() => (open = true)}
      class="inline-flex min-w-0 max-w-full cursor-pointer rounded-full transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-crimson"
    >
      <VerificationChip {chip} />
    </button>
  {:else}
    <VerificationChip {chip} />
  {/if}
</div>

<Dialog.Root {open} onOpenChange={(next) => (open = next)}>
  <Dialog.Portal>
    <Dialog.Overlay class="fixed inset-0 z-50 bg-black/45 backdrop-blur-[1px]" />
    <Dialog.Content
      class="fixed top-1/2 left-1/2 z-50 w-[min(92vw,28rem)] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border-subtle bg-surface-card p-5 shadow-xl focus:outline-none sm:p-6"
    >
      <div class="flex items-start justify-between gap-3">
        <Dialog.Title class="font-heading text-lg font-bold text-ink-primary">About Verification</Dialog.Title>
        <Dialog.Close
          aria-label="Close dialog"
          class="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-crimson"
        >
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" class="h-4 w-4">
            <path stroke-linecap="round" stroke-linejoin="round" d="M5 5l10 10M15 5L5 15" />
          </svg>
        </Dialog.Close>
      </div>
      <Dialog.Description class="mt-2 text-sm leading-relaxed text-ink-secondary">
        {#if verifiedBy}
          <strong class="font-semibold text-ink-primary">Verified by {verifiedBy}</strong> means a Geary maintainer reviewed this page's details against official BulSU sources as of {verifiedDate}.
        {:else}
          Verification means a Geary maintainer reviewed this page's details against official BulSU sources.
        {/if}
      </Dialog.Description>
      <p class="mt-3 text-sm leading-relaxed text-ink-secondary">
        University policies, fees, and links can still change after verification. The absence of a warning is not a guarantee that every detail is current. If you spot outdated information, please
        <a href="/contribute" class="font-medium text-brand-crimson hover:underline">suggest an update</a>.
      </p>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>
