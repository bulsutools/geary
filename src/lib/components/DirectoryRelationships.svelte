<script lang="ts">
  import AdminSelect from '#lib/components/admin/AdminSelect.svelte';
  import { Collapsible } from 'bits-ui';
  import { invalidateAll } from '$app/navigation';
  import type { CanonicalEntitySummary } from '#lib/server/directories/entity-catalog';
  import type { directoryRelationshipDetails } from '#lib/server/directories/entity-catalog';
  const { entityId }: { entityId: string } = $props();
  let open = $state(false);
  let query = $state('');
  let kind = $state('references');
  let targetId = $state('');
  let records = $state<CanonicalEntitySummary[]>([]);
  let relationships = $state<Awaited<ReturnType<typeof directoryRelationshipDetails>>>([]);
  let error = $state('');
  let saving = $state(false);
  let loading = $state(false);
  const endpoint = '/admin/directories/relationships';
  const field = 'w-full rounded-lg border border-border-strong bg-canvas-paper px-3 py-2 text-sm';

  $effect(() => {
    if (!open) return;
    const currentEntity = entityId;
    const controller = new AbortController();
    loading = true;
    fetch(endpoint + '?' + new URLSearchParams({ entity: currentEntity }), { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('Could not load related records.');
        const data = await response.json();
        relationships = data.relationships;
      }).catch((err) => { if (!controller.signal.aborted) error = err.message; })
      .finally(() => { if (!controller.signal.aborted) loading = false; });
    return () => controller.abort();
  });

  $effect(() => {
    if (!open) return;
    const currentQuery = query;
    const currentEntity = entityId;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(endpoint + '?' + new URLSearchParams({ entity: currentEntity, q: currentQuery }), { signal: controller.signal });
        if (!response.ok) throw new Error('Could not search records.');
        records = (await response.json()).records;
      } catch (err) {
        if (!controller.signal.aborted) error = err instanceof Error ? err.message : 'Could not search records.';
      }
    }, 200);
    return () => { clearTimeout(timer); controller.abort(); };
  });

  async function save(form: HTMLFormElement) {
    saving = true;
    error = '';
    try {
      const response = await fetch(endpoint, { method: 'POST', body: new FormData(form) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? 'Could not update relationship.');
      const refreshed = await fetch(endpoint + '?' + new URLSearchParams({ entity: entityId }));
      if (!refreshed.ok) throw new Error('Saved, but related records could not refresh.');
      relationships = (await refreshed.json()).relationships;
      await invalidateAll();
    } catch (err) { error = err instanceof Error ? err.message : 'Could not update relationship.'; }
    finally { saving = false; }
  }
</script>

<Collapsible.Root bind:open class="border-t border-border-subtle pt-3">
  <Collapsible.Trigger class="cursor-pointer py-1 text-sm font-semibold">Related records</Collapsible.Trigger>
  <Collapsible.Content class="geary-disclosure">
    <div class="space-y-3 pt-3">
      {#if error}<p role="alert" class="text-sm text-brand-crimson">{error}</p>{/if}
      {#if loading}<p role="status" class="text-sm text-ink-secondary">Loading related records…</p>{/if}
      <ul class="divide-y divide-border-subtle">
        {#each relationships as relation (relation.id)}
          <li class="flex items-start justify-between gap-2 py-2 text-sm">
            <span class="min-w-0 break-words">
              {relation.sourceId === entityId ? relation.targetName : relation.sourceName}
              <span class="block text-xs text-ink-secondary">{relation.kind.replaceAll('-', ' ')} · {relation.sourceId === entityId ? 'Outgoing' : 'Incoming'}{!relation.sourceAvailable || !relation.targetAvailable ? ' · Unavailable publicly' : ''}</span>
            </span>
            {#if relation.kind !== 'contained-in'}
              <form onsubmit={(event) => { event.preventDefault(); void save(event.currentTarget); }}>
                <input type="hidden" name="action" value="remove" />
                <input type="hidden" name="id" value={relation.id} />
                <button type="submit" disabled={saving} class="cursor-pointer text-xs text-brand-crimson disabled:opacity-50">Remove</button>
              </form>
            {/if}
          </li>
        {:else}
          {#if !loading}<li class="py-2 text-sm text-ink-secondary">No related records.</li>{/if}
        {/each}
      </ul>
      <form class="grid gap-2" onsubmit={(event) => { event.preventDefault(); void save(event.currentTarget); }}>
        <input type="hidden" name="sourceId" value={entityId} />
        <label class="grid gap-1 text-xs">Relationship
          <AdminSelect label="Relationship" name="kind" bind:value={kind} class={field}
            options={{ references: 'References', 'located-at': 'Located at', 'issued-by': 'Issued by', 'organized-by': 'Organized by', requires: 'Requires' }} />
        </label>
        <label class="grid gap-1 text-xs">Find record
          <input type="search" bind:value={query} class={field} />
        </label>
        <label class="grid gap-1 text-xs">Related record
          <AdminSelect label="Related record" name="targetId" bind:value={targetId} class={field}
            options={{ '': 'Choose a record', ...Object.fromEntries(records.map((record) => [record.id,
              record.name + ' · ' + (record.collection_slug ?? (record.kind === 'guide' ? 'Student Guides' : record.kind === 'document' ? 'Documents' : record.kind === 'event' ? 'Academic Calendar' : 'Campus Map'))
            ])) }} />
        </label>
        <button type="submit" disabled={saving || !targetId} class="justify-self-start rounded-lg border border-border-subtle px-3 py-2 text-xs font-semibold disabled:opacity-50">{saving ? 'Saving…' : 'Add relationship'}</button>
      </form>
    </div>
  </Collapsible.Content>
</Collapsible.Root>
