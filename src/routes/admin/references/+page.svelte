<script lang="ts">
  import type { PageProps } from './$types';
  import { enhance } from '$app/forms';

  const { data, form }: PageProps = $props();
  const field = 'rounded-lg border border-border-strong bg-canvas-paper px-3 py-2 text-sm';
  const button = field + ' cursor-pointer hover:border-brand-crimson';
  const PREVIEW = 8;

  function groupBy<T>(items: readonly T[], key: (item: T) => string) {
    const groups = new Map<string, T[]>();
    for (const item of items) {
      const label = key(item);
      const list = groups.get(label) ?? [];
      list.push(item);
      groups.set(label, list);
    }
    return [...groups.entries()].map(([label, grouped]) => ({ label, items: grouped }));
  }

  const unresolvedGroups = $derived(groupBy(data.monitoring.unresolved, (row) => row.reason));
  const unreferencedGroups = $derived(groupBy(data.monitoring.unreferenced, (row) => row.kind));
  const failureGroups = $derived(groupBy(data.monitoring.failures, (row) => row.error || 'Indexing failed'));
  const outgoingGroups = $derived(groupBy(data.inspection?.outgoing ?? [], (row) => row.kind));
  const incomingGroups = $derived(groupBy(data.inspection?.incoming ?? [], (row) => row.kind));
  const inspectionUnresolvedGroups = $derived(groupBy(data.inspection?.unresolved ?? [], (row) => row.reason));
  const legacyGroups = $derived(groupBy(data.unresolvedLegacy, (row) => row.kind));
  const unreferencedTotal = $derived(data.monitoring.counts?.unreferenced ?? data.monitoring.unreferenced.length);
</script>

<div class="mx-auto max-w-5xl space-y-6 px-4 py-8">
  <div>
    <h1 class="font-heading text-2xl font-bold text-ink-primary">Reference index</h1>
    <p class="mt-1 text-sm text-ink-secondary">
      Cross-resource links are detected from published content and structured fields. Reindex after a failed update, or rebuild the derived index.
    </p>
  </div>

  {#if form?.error}<p role="alert" class="text-sm text-brand-crimson">{form.error}</p>{/if}
  {#if form?.reindexed}<p role="status" class="text-sm text-ink-secondary">Reindexed {form.reindexed}.</p>{/if}
  {#if form?.rebuilt !== undefined}<p role="status" class="text-sm text-ink-secondary">Rebuilt {form.rebuilt} resources{form.failures ? ` with ${form.failures} failures` : ''}.</p>{/if}

  <dl class="grid gap-3 sm:grid-cols-4">
    <div class="rounded-xl border border-border-subtle bg-surface-card p-4"><dt class="text-xs text-ink-secondary">Relationships</dt><dd class="text-lg font-semibold">{data.monitoring.counts?.relationships ?? 0}</dd></div>
    <div class="rounded-xl border border-border-subtle bg-surface-card p-4"><dt class="text-xs text-ink-secondary">Derived references</dt><dd class="text-lg font-semibold">{data.monitoring.counts?.derived ?? 0}</dd></div>
    <div class="rounded-xl border border-border-subtle bg-surface-card p-4"><dt class="text-xs text-ink-secondary">Unresolved</dt><dd class="text-lg font-semibold">{data.monitoring.counts?.unresolved ?? 0}</dd></div>
    <div class="rounded-xl border border-border-subtle bg-surface-card p-4"><dt class="text-xs text-ink-secondary">Index failures</dt><dd class="text-lg font-semibold">{data.monitoring.counts?.failed ?? 0}</dd></div>
  </dl>

  <div class="flex flex-wrap gap-2">
    <form method="POST" action="?/rebuild" use:enhance>
      <button class={button} type="submit">Rebuild entire index</button>
    </form>
    <form method="GET" class="flex w-full min-w-0 flex-col gap-2 sm:w-auto sm:flex-1 sm:flex-row">
      <input class={field + ' min-w-0 w-full flex-1'} name="entity" value={data.entity} placeholder="Canonical ID, e.g. document:transcript-of-records" />
      <button class={button + ' w-full sm:w-auto'} type="submit">Inspect</button>
    </form>
  </div>

  {#if data.inspection}
    <section class="space-y-3 rounded-xl border border-border-subtle p-4">
      <h2 class="font-heading text-base font-semibold">Inspect {data.entity}</h2>
      <p class="text-xs text-ink-secondary">Status: {data.inspection.state?.status ?? 'not indexed'}{data.inspection.state?.error ? ` · ${data.inspection.state.error}` : ''}</p>
      <form method="POST" action={'?/reindex&entity=' + encodeURIComponent(data.entity)} use:enhance>
        <input type="hidden" name="entityId" value={data.entity} />
        <button class={button} type="submit">Reindex this resource</button>
      </form>
      <div class="grid gap-4 md:grid-cols-2">
        <div>
          <h3 class="text-sm font-semibold">Outgoing ({data.inspection.outgoing.length})</h3>
          {#if outgoingGroups.length === 0}
            <p class="mt-2 text-xs text-ink-secondary">None</p>
          {:else}
            <div class="mt-2 space-y-2">
              {#each outgoingGroups as group (group.label)}
                <details class="rounded-lg border border-border-subtle px-3 py-2" open={group.items.length <= PREVIEW}>
                  <summary class="cursor-pointer text-xs font-semibold">{group.label} · {group.items.length}</summary>
                  <ul class="mt-2 space-y-1 text-xs">
                    {#each group.items.slice(0, PREVIEW) as row (row.id)}
                      <li><a class="text-brand-crimson hover:underline" href={'/admin/references?entity=' + encodeURIComponent(row.targetId)}>{row.targetId}</a></li>
                    {/each}
                  </ul>
                  {#if group.items.length > PREVIEW}
                    <details class="mt-2">
                      <summary class="cursor-pointer text-xs font-semibold text-ink-secondary">Show {group.items.length - PREVIEW} more</summary>
                      <ul class="mt-2 space-y-1 text-xs">
                        {#each group.items.slice(PREVIEW) as row (row.id)}
                          <li><a class="text-brand-crimson hover:underline" href={'/admin/references?entity=' + encodeURIComponent(row.targetId)}>{row.targetId}</a></li>
                        {/each}
                      </ul>
                    </details>
                  {/if}
                </details>
              {/each}
            </div>
          {/if}
        </div>
        <div>
          <h3 class="text-sm font-semibold">Incoming ({data.inspection.incoming.length})</h3>
          {#if incomingGroups.length === 0}
            <p class="mt-2 text-xs text-ink-secondary">None</p>
          {:else}
            <div class="mt-2 space-y-2">
              {#each incomingGroups as group (group.label)}
                <details class="rounded-lg border border-border-subtle px-3 py-2" open={group.items.length <= PREVIEW}>
                  <summary class="cursor-pointer text-xs font-semibold">{group.label} · {group.items.length}</summary>
                  <ul class="mt-2 space-y-1 text-xs">
                    {#each group.items.slice(0, PREVIEW) as row (row.id)}
                      <li><a class="text-brand-crimson hover:underline" href={'/admin/references?entity=' + encodeURIComponent(row.sourceId)}>{row.sourceId}</a></li>
                    {/each}
                  </ul>
                  {#if group.items.length > PREVIEW}
                    <details class="mt-2">
                      <summary class="cursor-pointer text-xs font-semibold text-ink-secondary">Show {group.items.length - PREVIEW} more</summary>
                      <ul class="mt-2 space-y-1 text-xs">
                        {#each group.items.slice(PREVIEW) as row (row.id)}
                          <li><a class="text-brand-crimson hover:underline" href={'/admin/references?entity=' + encodeURIComponent(row.sourceId)}>{row.sourceId}</a></li>
                        {/each}
                      </ul>
                    </details>
                  {/if}
                </details>
              {/each}
            </div>
          {/if}
        </div>
      </div>
      {#if data.inspection.unresolved.length}
        <div>
          <h3 class="text-sm font-semibold">Unresolved from this resource ({data.inspection.unresolved.length})</h3>
          <div class="mt-2 space-y-2">
            {#each inspectionUnresolvedGroups as group (group.label)}
              <details class="rounded-lg border border-border-subtle px-3 py-2" open={group.items.length <= PREVIEW}>
                <summary class="cursor-pointer text-xs font-semibold">{group.label} · {group.items.length}</summary>
                <ul class="mt-2 space-y-1 text-xs">
                  {#each group.items.slice(0, PREVIEW) as row (row.id)}
                    <li>{row.href}</li>
                  {/each}
                </ul>
                {#if group.items.length > PREVIEW}
                  <details class="mt-2">
                    <summary class="cursor-pointer text-xs font-semibold text-ink-secondary">Show {group.items.length - PREVIEW} more</summary>
                    <ul class="mt-2 space-y-1 text-xs">
                      {#each group.items.slice(PREVIEW) as row (row.id)}
                        <li>{row.href}</li>
                      {/each}
                    </ul>
                  </details>
                {/if}
              </details>
            {/each}
          </div>
        </div>
      {/if}
    </section>
  {/if}

  <section class="space-y-2">
    <h2 class="font-heading text-base font-semibold">Unresolved internal references ({data.monitoring.unresolved.length})</h2>
    {#if unresolvedGroups.length === 0}
      <p class="text-xs text-ink-secondary">None</p>
    {:else}
      <div class="space-y-2">
        {#each unresolvedGroups as group (group.label)}
          <details class="rounded-lg border border-border-subtle px-3 py-2">
            <summary class="cursor-pointer text-sm font-semibold">{group.label} · {group.items.length}</summary>
            <ul class="mt-2 space-y-1 text-xs">
              {#each group.items.slice(0, PREVIEW) as row (row.id)}
                <li class="py-1"><a class="text-brand-crimson hover:underline" href={'/admin/references?entity=' + encodeURIComponent(row.sourceId)}>{row.sourceId}</a> → {row.href}</li>
              {/each}
            </ul>
            {#if group.items.length > PREVIEW}
              <details class="mt-2">
                <summary class="cursor-pointer text-xs font-semibold text-ink-secondary">Show {group.items.length - PREVIEW} more</summary>
                <ul class="mt-2 space-y-1 text-xs">
                  {#each group.items.slice(PREVIEW) as row (row.id)}
                    <li class="py-1"><a class="text-brand-crimson hover:underline" href={'/admin/references?entity=' + encodeURIComponent(row.sourceId)}>{row.sourceId}</a> → {row.href}</li>
                  {/each}
                </ul>
              </details>
            {/if}
          </details>
        {/each}
      </div>
    {/if}
  </section>

  <section class="space-y-2">
    <h2 class="font-heading text-base font-semibold">Indexing failures ({data.monitoring.failures.length})</h2>
    {#if failureGroups.length === 0}
      <p class="text-xs text-ink-secondary">None</p>
    {:else}
      <div class="space-y-2">
        {#each failureGroups as group (group.label)}
          <details class="rounded-lg border border-border-subtle px-3 py-2">
            <summary class="cursor-pointer text-sm font-semibold">{group.label} · {group.items.length}</summary>
            <ul class="mt-2 space-y-1 text-xs">
              {#each group.items.slice(0, PREVIEW) as row (row.entityId)}
                <li class="py-1"><a class="text-brand-crimson hover:underline" href={'/admin/references?entity=' + encodeURIComponent(row.entityId)}>{row.entityId}</a></li>
              {/each}
            </ul>
            {#if group.items.length > PREVIEW}
              <details class="mt-2">
                <summary class="cursor-pointer text-xs font-semibold text-ink-secondary">Show {group.items.length - PREVIEW} more</summary>
                <ul class="mt-2 space-y-1 text-xs">
                  {#each group.items.slice(PREVIEW) as row (row.entityId)}
                    <li class="py-1"><a class="text-brand-crimson hover:underline" href={'/admin/references?entity=' + encodeURIComponent(row.entityId)}>{row.entityId}</a></li>
                  {/each}
                </ul>
              </details>
            {/if}
          </details>
        {/each}
      </div>
    {/if}
  </section>

  <section class="space-y-2">
    <h2 class="font-heading text-base font-semibold">Resources with no incoming references ({unreferencedTotal})</h2>
    {#if unreferencedGroups.length === 0}
      <p class="text-xs text-ink-secondary">None</p>
    {:else}
      <div class="space-y-2">
        {#each unreferencedGroups as group (group.label)}
          <details class="rounded-lg border border-border-subtle px-3 py-2">
            <summary class="cursor-pointer text-sm font-semibold">{group.label} · {group.items.length}</summary>
            <ul class="mt-2 space-y-1 text-xs">
              {#each group.items.slice(0, PREVIEW) as row (row.id)}
                <li class="py-1"><a class="text-brand-crimson hover:underline" href={'/admin/references?entity=' + encodeURIComponent(row.id)}>{row.name}</a></li>
              {/each}
            </ul>
            {#if group.items.length > PREVIEW}
              <details class="mt-2">
                <summary class="cursor-pointer text-xs font-semibold text-ink-secondary">Show {group.items.length - PREVIEW} more</summary>
                <ul class="mt-2 space-y-1 text-xs">
                  {#each group.items.slice(PREVIEW) as row (row.id)}
                    <li class="py-1"><a class="text-brand-crimson hover:underline" href={'/admin/references?entity=' + encodeURIComponent(row.id)}>{row.name}</a></li>
                  {/each}
                </ul>
              </details>
            {/if}
          </details>
        {/each}
      </div>
    {/if}
  </section>

  {#if data.unresolvedLegacy.length}
    <section class="space-y-2">
      <h2 class="font-heading text-base font-semibold">Preserved unresolved legacy relationships ({data.unresolvedLegacy.length})</h2>
      <div class="space-y-2">
        {#each legacyGroups as group (group.label)}
          <details class="rounded-lg border border-border-subtle px-3 py-2">
            <summary class="cursor-pointer text-sm font-semibold">{group.label} · {group.items.length}</summary>
            <ul class="mt-2 space-y-1 text-xs">
              {#each group.items.slice(0, PREVIEW) as item (item.id)}
                <li class="py-1">{item.ownerDomain}:{item.ownerId} → {item.targetDomain}:{item.targetId}</li>
              {/each}
            </ul>
            {#if group.items.length > PREVIEW}
              <details class="mt-2">
                <summary class="cursor-pointer text-xs font-semibold text-ink-secondary">Show {group.items.length - PREVIEW} more</summary>
                <ul class="mt-2 space-y-1 text-xs">
                  {#each group.items.slice(PREVIEW) as item (item.id)}
                    <li class="py-1">{item.ownerDomain}:{item.ownerId} → {item.targetDomain}:{item.targetId}</li>
                  {/each}
                </ul>
              </details>
            {/if}
          </details>
        {/each}
      </div>
    </section>
  {/if}
</div>
