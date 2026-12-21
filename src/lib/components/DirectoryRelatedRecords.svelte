<script lang="ts">
  import GuideResourceCard from './GuideResourceCard.svelte';
  import type { ResourceAction } from '#lib/resource-links';
  const { actions = [] }: { actions?: ResourceAction[] } = $props();
</script>

{#if actions.length}
  <section aria-label="Related resources" class="mt-4 space-y-2">
    <h3 class="text-sm font-semibold">Related resources</h3>
    {#each actions as action (action.href)}
      <GuideResourceCard {action} />
    {/each}
  </section>
{/if}
