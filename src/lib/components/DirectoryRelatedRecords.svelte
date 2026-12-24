<script lang="ts">
  import GuideResourceCard from './GuideResourceCard.svelte';
  import { domainLabels } from '#lib/geary-resources';
  import type { ResourceAction } from '#lib/resource-links';

  const PREVIEW = 8;
  const order: ResourceAction['destination'][] = ['guide', 'document', 'directory', 'map', 'calendar'];
  const { actions = [] }: { actions?: ResourceAction[] } = $props();

  const groups = $derived.by(() => {
    const unique = new Map<string, ResourceAction>();
    for (const action of actions) {
      if (!unique.has(action.href)) unique.set(action.href, action);
    }
    return order
      .map((destination) => ({
        destination,
        label: domainLabels[destination],
        items: [...unique.values()].filter((item) => item.destination === destination),
      }))
      .filter((group) => group.items.length > 0);
  });
</script>

{#if groups.length}
  <section aria-label="Related resources" class="mt-4 space-y-4">
    <h3 class="text-sm font-semibold">Related resources</h3>
    {#each groups as group (group.destination)}
      <div class="space-y-2">
        <h4 class="text-xs font-semibold uppercase tracking-wider text-ink-secondary">{group.label}</h4>
        {#each group.items.slice(0, PREVIEW) as action (action.href)}
          <GuideResourceCard {action} />
        {/each}
        {#if group.items.length > PREVIEW}
          <details class="rounded-lg border border-border-subtle px-3 py-2">
            <summary class="cursor-pointer text-xs font-semibold text-ink-secondary">Show {group.items.length - PREVIEW} more</summary>
            <div class="mt-2 space-y-2">
              {#each group.items.slice(PREVIEW) as action (action.href)}
                <GuideResourceCard {action} />
              {/each}
            </div>
          </details>
        {/if}
      </div>
    {/each}
  </section>
{/if}
