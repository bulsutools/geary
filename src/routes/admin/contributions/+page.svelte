<script lang="ts">
  import type { PageProps } from './$types';

  const { data }: PageProps = $props();
  const types: Record<string, string> = {
    correction: 'Correction', topic: 'Topic suggestion', draft: 'Article draft', source: 'Source',
  };
  let filter = $state('all');
  const visible = $derived(data.contributions.filter((item) => filter === 'all' || item.status === filter));
</script>

<div class="mx-auto w-full max-w-4xl space-y-5">
  <div class="flex flex-wrap items-end justify-between gap-3">
    <div>
      <h1 class="font-heading text-2xl font-bold text-ink-primary">Contributions</h1>
    </div>
    <label class="text-sm font-medium text-ink-primary">Status
      <select bind:value={filter} class="ml-2 h-10 rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm">
        <option value="all">All</option><option value="new">New</option><option value="in-review">In review</option><option value="resolved">Resolved</option>
      </select>
    </label>
  </div>
  {#if data.deleted}<p role="status" class="text-sm text-ink-secondary">Contribution deleted.</p>{/if}
  {#if visible.length === 0}
    <p class="rounded-xl border border-border-subtle bg-surface-card p-5 text-sm text-ink-secondary">No contributions to show.</p>
  {:else}
    <div class="space-y-3">
      {#each visible as item (item.id)}
        <a href={`/admin/contributions/${encodeURIComponent(item.id)}`} class="block rounded-xl border border-border-subtle bg-surface-card p-4 transition-colors hover:border-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson">
          <span class="flex flex-wrap items-center justify-between gap-2">
            <span class="font-semibold text-ink-primary">{types[item.type] ?? item.type}</span>
            <span class="rounded-full bg-surface-subtle px-2 py-1 text-xs font-medium text-ink-secondary">{item.status === 'in-review' ? 'In review' : item.status === 'resolved' ? 'Resolved' : 'New'}</span>
          </span>
          <span class="mt-1 block text-xs text-ink-muted">{item.createdAt.slice(0, 16).replace('T', ' ')} UTC · {item.name || 'Anonymous'}</span>
          <span class="mt-2 block line-clamp-2 break-words text-sm text-ink-secondary">{item.message}</span>
        </a>
      {/each}
    </div>
  {/if}
</div>
