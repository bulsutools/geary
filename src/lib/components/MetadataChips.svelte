<script lang="ts">
  import { Dialog } from 'bits-ui';
  import type { ArticleFreshness } from '#lib/freshness';

  interface Props {
    freshness?: ArticleFreshness;
    verifiedBy?: string | null;
    formattedDate?: string;
    class?: string;
  }

  const { freshness, verifiedBy, formattedDate, class: className = '' }: Props = $props();

  let activeModal = $state<'freshness' | 'verification' | null>(null);
  let open = $derived(activeModal !== null);
</script>

{#if freshness || verifiedBy}
  <div class={`flex min-w-0 flex-wrap items-center gap-2 ${className}`}>
    {#if freshness}
      {@const chipClass =
        freshness.status === 'current'
          ? 'bg-emerald-500/15 text-emerald-800 hover:bg-emerald-500/25 [.dark_&]:text-emerald-300'
          : freshness.status === 'aging'
            ? 'bg-amber-500/15 text-amber-800 hover:bg-amber-500/25 [.dark_&]:text-amber-300'
            : 'bg-brand-crimson-wash text-brand-crimson hover:opacity-90'}
      <button
        type="button"
        onclick={() => (activeModal = 'freshness')}
        class={`inline-flex min-w-0 cursor-pointer items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-crimson ${chipClass}`}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-3 w-3 shrink-0">
          <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
          <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
        </svg>
        {freshness.score}% fresh{freshness.status === 'aging' ? ' · Details may have changed' : ''}
      </button>
    {/if}

    {#if verifiedBy}
      <button
        type="button"
        onclick={() => (activeModal = 'verification')}
        class="inline-flex min-w-0 max-w-full cursor-pointer items-center gap-1 rounded-full bg-brand-crimson-wash px-2 py-0.5 text-[11px] font-medium text-brand-crimson transition-opacity [overflow-wrap:anywhere] hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-crimson"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="h-3 w-3 shrink-0">
          <path d="m5 12 4 4L19 6" />
        </svg>
        Verified by {verifiedBy}
      </button>
    {/if}
  </div>
{/if}

<Dialog.Root
  {open}
  onOpenChange={(next) => {
    if (!next) activeModal = null;
  }}
>
  <Dialog.Portal>
    <Dialog.Overlay class="fixed inset-0 z-50 bg-black/45 backdrop-blur-[1px]" />
    <Dialog.Content
      class="fixed top-1/2 left-1/2 z-50 w-[min(92vw,28rem)] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border-subtle bg-surface-card p-5 shadow-xl focus:outline-none sm:p-6"
    >
      <div class="flex items-start justify-between gap-3">
        <Dialog.Title class="font-heading text-lg font-bold text-ink-primary">
          {activeModal === 'freshness' ? 'About Freshness' : 'About Verification'}
        </Dialog.Title>
        <Dialog.Close
          aria-label="Close dialog"
          class="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-crimson"
        >
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" class="h-4 w-4">
            <path stroke-linecap="round" stroke-linejoin="round" d="M5 5l10 10M15 5L5 15" />
          </svg>
        </Dialog.Close>
      </div>

      {#if activeModal === 'freshness' && freshness}
        <Dialog.Description class="mt-2 text-sm leading-relaxed text-ink-secondary">
          Freshness estimates how recently this page was updated{formattedDate ? ` (last updated ${formattedDate})` : ''}. The score is currently <strong class="font-semibold text-ink-primary">{freshness.score}%</strong>.
        </Dialog.Description>
        <ul class="mt-4 space-y-2 text-sm text-ink-secondary">
          <li class="flex items-start gap-2">
            <span class="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-emerald-500"></span>
            <span><strong class="font-medium text-ink-primary">Current:</strong> Recently updated and likely up to date.</span>
          </li>
          <li class="flex items-start gap-2">
            <span class="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-amber-500"></span>
            <span><strong class="font-medium text-ink-primary">Aging:</strong> Some details like fees, schedules, or requirements may have changed.</span>
          </li>
          <li class="flex items-start gap-2">
            <span class="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-crimson"></span>
            <span><strong class="font-medium text-ink-primary">Stale:</strong> Due for review. Confirm directly with the official office or source.</span>
          </li>
        </ul>
      {:else if activeModal === 'verification'}
        <Dialog.Description class="mt-2 text-sm leading-relaxed text-ink-secondary">
          {#if verifiedBy}
            <strong class="font-semibold text-ink-primary">Verified by {verifiedBy}</strong> means a Geary maintainer reviewed this page's details against official BulSU sources{formattedDate ? ` as of ${formattedDate}` : ''}.
          {:else}
            Verification means a Geary maintainer reviewed this page's details against official BulSU sources.
          {/if}
        </Dialog.Description>
        <p class="mt-3 text-sm leading-relaxed text-ink-secondary">
          University policies, fees, and links can still change after verification. If you spot outdated information, please
          <a href="/contribute" class="font-medium text-brand-crimson hover:underline">suggest an update</a>.
        </p>
      {/if}
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>
