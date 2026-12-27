<script lang="ts">
  import { enhance } from '$app/forms';
  import { Button } from 'bits-ui';
  import { formatAdminDate } from './management-styles';

  let {
    verifiedAt = null,
    needsReview = false,
    action = '?/markVerified',
    onVerified,
  }: {
    verifiedAt?: string | null;
    needsReview?: boolean;
    action?: string;
    onVerified?: (nextVerifiedAt: string) => void;
  } = $props();

  let saving = $state(false);
  let feedback = $state('');
</script>

<form
  method="POST"
  {action}
  class="inline-flex flex-wrap items-center gap-2"
  use:enhance={() => {
    saving = true;
    feedback = '';
    return async ({ result, update }) => {
      await update({ reset: false, navigate: false });
      saving = false;
      if (result.type === 'success') {
        const nextDate = typeof result.data?.verifiedAt === 'string' ? result.data.verifiedAt : null;
        if (nextDate) onVerified?.(nextDate);
        feedback = 'Marked accurate.';
      }
    };
  }}
>
  {#if verifiedAt}
    <span class={`rounded-md px-2 py-1 text-xs font-medium ${needsReview ? 'bg-amber-500/15 text-amber-800 [.dark_&]:text-amber-200' : 'bg-emerald-500/15 text-emerald-800 [.dark_&]:text-emerald-200'}`}>
      Verified {formatAdminDate(verifiedAt)}
    </span>
  {/if}
  <Button.Root
    type="submit"
    disabled={saving}
    class="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border-strong bg-surface-card px-4 py-2 text-sm font-semibold text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-crimson disabled:cursor-not-allowed disabled:opacity-50"
  >
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="size-4 shrink-0 text-emerald-600 [.dark_&]:text-emerald-400">
      <path d="M20 6 9 17l-5-5" />
    </svg>
    {saving ? 'Saving…' : 'Mark still accurate'}
  </Button.Root>
  {#if feedback}
    <span role="status" class="text-xs font-medium text-emerald-700 [.dark_&]:text-emerald-300">{feedback}</span>
  {/if}
</form>
