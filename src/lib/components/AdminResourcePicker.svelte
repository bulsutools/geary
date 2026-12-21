<script lang="ts">
  import { domainLabels, resourceDescription, type Domain, type GearyResource } from '#lib/geary-resources';

  let {
    resources, domain, value, onSelect, onQuery, loading = false, failed = false,
  }: {
    resources: GearyResource[];
    domain: Domain;
    value: string;
    onSelect: (value: string) => void;
    onQuery: (value: string) => void;
    loading?: boolean;
    failed?: boolean;
  } = $props();

  const selected = $derived(resources.find((item) => item.id === value));
  const field = 'w-full min-w-0 rounded-lg border border-border-strong bg-canvas-paper px-3 py-2 text-sm text-ink-primary';
</script>

<div class="grid min-w-0 gap-2">
  <label class="grid gap-1 text-sm">
    Search {domainLabels[domain]} resources
    <input class={field} type="search" oninput={(event) => onQuery(event.currentTarget.value)} placeholder="Search by name, campus or cycle"
      onkeydown={(event) => { if (event.key === 'Enter') event.preventDefault(); }} />
  </label>
  <label class="grid gap-1 text-sm">
    Destination
    <select class={field} {value} onchange={(event) => onSelect(event.currentTarget.value)}>
      <option value="">Select a destination</option>
      {#if value && !selected}<option {value}>Unavailable selection</option>{/if}
      {#each resources as item (item.id)}
        <option value={item.id}>{resourceDescription(item)}</option>
      {/each}
    </select>
  </label>
  {#if selected}
    <a href={selected.href} target="_blank" rel="noopener noreferrer" class="justify-self-start text-xs font-medium text-brand-crimson hover:underline">
      Preview {selected.title} <span aria-hidden="true">↗</span>
    </a>
  {:else if failed}
    <p role="alert" class="text-xs text-brand-crimson">Could not load resources. Change the search to retry.</p>
  {:else if loading}
    <p role="status" class="text-xs text-ink-secondary">Loading resources…</p>
  {:else if !resources.length}
    <p class="text-xs text-ink-secondary">No matching resources.</p>
  {/if}
</div>
