<script lang="ts">
  interface Props {
    lastVerifiedAt?: string | null;
    verifiedBy?: string | null;
    formattedDate?: string;
    class?: string;
  }

  const { lastVerifiedAt = null, class: className = '' }: Props = $props();

  const verifiedDate = $derived(lastVerifiedAt ? lastVerifiedAt.slice(0, 10) : null);
</script>

{#if verifiedDate}
  <div class={`flex min-w-0 flex-wrap items-center gap-2 ${className}`}>
    <span class="inline-flex min-w-0 items-center rounded-full bg-surface-subtle px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
      Last verified {verifiedDate}
    </span>
  </div>
{/if}
