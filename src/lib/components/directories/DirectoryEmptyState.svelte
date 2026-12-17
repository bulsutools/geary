<script lang="ts">
  interface Props {
    itemLabel?: string;
    onClear: () => void;
  }

  const { itemLabel = 'entries', onClear }: Props = $props();
</script>

<div class="rounded-xl border border-border-subtle bg-surface-card px-6 py-10 text-center">
  <p class="text-sm font-medium text-ink-primary">No matching {itemLabel} found.</p>
  <p class="mt-1 text-xs text-ink-secondary">Try a different search term or filter.</p>
  <button
    type="button"
    onclick={onClear}
    class="mt-4 inline-flex cursor-pointer items-center rounded-lg border border-border-strong bg-canvas-paper px-3.5 py-2 text-xs font-medium text-ink-primary transition-colors hover:border-brand-crimson hover:text-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson"
  >
    Clear filters
  </button>
</div>
