<script lang="ts">
  import GuideResourceCard from './GuideResourceCard.svelte';
  import type { GuideCardPreview } from '#lib/resource-links';

  const { card, onRemove }: { card?: GuideCardPreview; onRemove?: () => void } = $props();
</script>

<div class="relative my-3 space-y-1 rounded-xl">
  {#if card?.action.href}
    <GuideResourceCard action={card.action} detail={card.detail} applicability={card.applicability} preview />
  {:else}
    <div class="rounded-xl border border-border-subtle bg-surface-subtle p-4 text-sm text-ink-secondary">
      {#if card}<p>{card.action.label}</p>{/if}
      <p class="text-sm text-ink-secondary">Unavailable Geary resource</p>
    </div>
  {/if}
  <div class="flex items-center justify-end gap-3 px-1 text-xs">
    {#if onRemove}<button type="button" aria-label={`Remove ${card?.action.label ?? 'resource'} card`}
      onclick={onRemove} class="cursor-pointer text-ink-secondary hover:text-brand-crimson">Remove card</button>{/if}
  </div>
</div>
