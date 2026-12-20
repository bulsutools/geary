<script lang="ts">
  import { enhance } from '$app/forms';
  import { domainLabels, eligibleTarget, relationshipEditor, relationshipKinds, type Domain, type RelationshipKind } from '#lib/cross-feature';
  import type { PageProps } from './$types';

  const { data, form }: PageProps = $props();
  const fields = 'rounded-lg border border-border-strong bg-canvas-paper px-3 py-2 text-sm text-ink-primary';
  const link = 'text-brand-crimson hover:underline';
  const button = fields + ' hover:bg-surface-subtle disabled:opacity-50';
  let search = $state('');
  let originDomain = $state('');
  let targetDomain = $state('');
  let status = $state('');
  let type = $state('');
  let applicability = $state('');
  let editingId = $state<string>();
  let kind = $state<RelationshipKind>();
  let targetQuery = $state('');
  let targetId = $state('');
  let section = $state('');
  let label = $state('');
  let upcoming = $state(false);
  let review = $state(false);

  const resources = $derived(new Map(data.resources.map((resource) => [`${resource.domain}:${resource.id}`, resource])));
  function get(ref: { domain: Domain; id: string }) { return resources.get(`${ref.domain}:${ref.id}`); }
  const options = $derived(Object.entries(relationshipKinds).filter(([key, value]) =>
    value.owner === data.scoped?.domain && (key !== 'office-location' || data.scoped.office)
      && (key !== 'directory-procedure' || !data.scoped.id.includes(':'))));
  const candidates = $derived(kind ? data.resources.filter((item) => eligibleTarget(kind!, item)) : []);
  const target = $derived(candidates.find((item) => item.id === targetId));
  const matches = $derived(candidates.filter((item) => !targetQuery.trim() || describe(item).toLowerCase().includes(targetQuery.trim().toLowerCase())));
  const visibleTargets = $derived(matches.includes(target!) || !target ? matches : [target, ...matches]);
  const availableStatuses = ['Valid', 'Broken', 'Unavailable', 'Legacy', 'Review', 'Historical', 'Pending date'];
  const referenceTypes = $derived([...new Set(data.references.map((row) => row.kind))].sort());
  const visibleReferences = $derived(data.references.filter((row) => {
    const owner = get(row.owner);
    const target = get(row.target);
    return (!originDomain || row.owner.domain === originDomain)
      && (!targetDomain || row.target.domain === targetDomain)
      && (!status || row.status === status)
      && (!type || row.kind === type)
      && (!applicability || [owner?.campus, owner?.cycle, target?.campus, target?.cycle].join(' ').toLowerCase().includes(applicability.toLowerCase()))
      && (!search || [owner?.title, target?.title, row.owner.id, row.target.id, row.href].join(' ').toLowerCase().includes(search.toLowerCase()));
  }));

  function describe(item: (typeof data.resources)[number]) {
    return [item.title, item.campus, item.detail, item.cycle, item.audience, item.available ? '' : 'Unavailable'].filter(Boolean).join(' · ');
  }

  function edit(id?: string) {
    const row = data.structured.find((item) => item.id === id);
    editingId = row?.id;
    kind = row?.kind as RelationshipKind | undefined;
    targetId = row?.targetId ?? '';
    section = row?.section ?? '';
    label = row?.label ?? '';
    upcoming = row?.upcoming ?? false;
    review = row?.review ?? false;
    targetQuery = '';
  }
</script>

<div class="space-y-6">
  <header>
    {#if data.scoped}
      <a class={link} href={data.scoped.editor}>← Back to resource editor</a>
      <h1 class="mt-2 font-heading text-2xl font-bold">{data.scoped.title}</h1>
      <p class="text-sm text-ink-secondary">{domainLabels[data.scoped.domain]} · Cross-Feature Relationships</p>
    {:else}
      <h1 class="font-heading text-2xl font-bold">Cross-Feature Integration</h1>
      <p class="text-sm text-ink-secondary">Inspect links across Geary and open the resource that owns each relationship.</p>
    {/if}
  </header>
  {#if form?.error}<p role="alert" class="text-brand-crimson">{form.error}</p>{/if}
  {#if form?.saved}<p role="status" class="text-ink-secondary">Relationship changes saved.</p>{/if}

  {#if data.scoped}
    {@const owner = data.scoped}
    <section class="space-y-3 rounded-xl border border-border-subtle bg-surface-card p-4">
      <h2 class="font-heading text-lg font-bold">Outgoing relationships</h2>
      {#each data.structured as row (row.id)}
        {@const target = get({ domain: row.targetDomain as Domain, id: row.targetId })}
        <div class="flex flex-wrap items-center gap-2 border-b border-border-subtle pb-2 text-sm">
          <span class="grow">{relationshipKinds[row.kind as RelationshipKind]?.label} · {target?.title ?? row.targetId}</span>
          <button type="button" class={button} onclick={() => edit(row.id)}>Edit</button>
          <form method="POST" action="?/remove&domain={owner.domain}&id={encodeURIComponent(owner.id)}" use:enhance={() => {
            return async ({ result, update }) => { if (result.type === 'success') edit(); await update(); };
          }}>
            <input type="hidden" name="relationshipId" value={row.id} />
            <input type="hidden" name="ownerDomain" value={owner.domain} />
            <input type="hidden" name="ownerId" value={owner.id} />
            <button class={button}>Remove</button>
          </form>
        </div>
      {:else}
        <p class="text-sm text-ink-secondary">No structured outgoing relationships.</p>
      {/each}
      {#if options.length && owner.available}
        <form class="grid gap-3 sm:max-w-xl" method="POST" action="?/save&domain={owner.domain}&id={encodeURIComponent(owner.id)}" use:enhance={() => {
          return async ({ result, update }) => { if (result.type === 'success') edit(); await update(); };
        }}>
          <input type="hidden" name="ownerDomain" value={owner.domain} />
          <input type="hidden" name="ownerId" value={owner.id} />
          <input type="hidden" name="relationshipId" value={editingId ?? ''} />
          <h3 class="font-semibold">{editingId ? 'Edit relationship' : 'Add relationship'}</h3>
          <label class="grid gap-1 text-sm">Relationship type
            <select class={fields} name="kind" bind:value={kind} onchange={() => { targetId = ''; targetQuery = ''; section = ''; }} required>
              <option value={undefined} disabled>Select a type</option>
              {#each options as [value, option] (value)}<option {value}>{option.label}</option>{/each}
            </select>
          </label>
          {#if kind}
            <input type="hidden" name="targetDomain" value={relationshipKinds[kind].target} />
            <label class="grid gap-1 text-sm">Search {domainLabels[relationshipKinds[kind].target]} resources
              <input class={fields} type="search" bind:value={targetQuery} placeholder="Search by name, campus or cycle" />
            </label>
            <label class="grid gap-1 text-sm">Destination
              <select class={fields} name="targetId" bind:value={targetId} onchange={() => { section = ''; }} required>
                <option value="">Select a destination</option>
                {#each visibleTargets as item (item.id)}
                  <option value={item.id} disabled={!item.available || (kind === 'office-location' && item.campus !== owner.campus)}>{describe(item)}</option>
                {/each}
              </select>
            </label>
            {#if target?.sections.length}
              <label class="grid gap-1 text-sm">Guide section
                <select class={fields} name="section" bind:value={section}>
                  <option value="">Entire guide</option>
                  {#each target.sections as item (item)}<option value={item}>{item.replaceAll('-', ' ')}</option>{/each}
                </select>
              </label>
            {/if}
            <label class="grid gap-1 text-sm">Public label (optional)
              <input class={fields} name="label" bind:value={label} maxlength="200" />
            </label>
            {#if kind === 'event-procedure' && section}
              <label class="flex gap-2 text-sm"><input type="checkbox" name="upcoming" bind:checked={upcoming} /> Show upcoming dates in the guide</label>
            {/if}
            <label class="flex gap-2 text-sm"><input type="checkbox" name="review" bind:checked={review} /> Needs editorial review before appearing publicly</label>
          {/if}
          <div class="flex gap-2">
            <button class={button} disabled={!kind || !target?.available || (kind === 'office-location' && target.campus !== owner.campus)}>Save relationship</button>
            {#if editingId}<button type="button" class={button} onclick={() => edit()}>Cancel edit</button>{/if}
          </div>
        </form>
      {/if}
    </section>
  {:else}
    <dl class="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
      {#each [
        ['Structured', data.structured.length],
        ['Contextual links', data.references.filter((row) => row.mechanism === 'Contextual').length],
        ['Legacy metadata', data.references.filter((row) => row.mechanism === 'Legacy metadata').length],
        ...availableStatuses.map((name) => [name, data.references.filter((row) => row.status === name).length]),
      ] as [name, count] (name)}
        <div class="rounded-lg border border-border-subtle bg-surface-card p-3"><dt>{name}</dt><dd class="text-lg font-bold">{count}</dd></div>
      {/each}
    </dl>
    <p class="text-sm text-ink-secondary">Valid means the destination resolves and passes applicability checks. Review flags still require an editorial decision.</p>
  {/if}

  <section class="space-y-3">
    <h2 class="font-heading text-lg font-bold">{data.scoped ? 'Incoming references and contextual links' : 'Relationship inventory'}</h2>
    {#if data.scoped}
      <p class="text-sm text-ink-secondary">Resolve incoming references before permanent deletion. Open the originating editor to update contextual links or legacy fields, or manage a structured relationship on its owner.</p>
    {:else}
      <div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <input aria-label="Search relationships" class={fields} type="search" placeholder="Search resources or links" bind:value={search} />
        <select aria-label="Origin domain" class={fields} bind:value={originDomain}>
          <option value="">Any origin domain</option>
          {#each Object.entries(domainLabels) as [value, title] (value)}<option {value}>{title}</option>{/each}
        </select>
        <select aria-label="Target domain" class={fields} bind:value={targetDomain}>
          <option value="">Any target domain</option>
          {#each Object.entries(domainLabels) as [value, title] (value)}<option {value}>{title}</option>{/each}
        </select>
        <select aria-label="Relationship type" class={fields} bind:value={type}>
          <option value="">Any relationship type</option>
          {#each referenceTypes as value (value)}<option {value}>{value}</option>{/each}
        </select>
        <select aria-label="Validation status" class={fields} bind:value={status}>
          <option value="">Any validation status</option>
          {#each availableStatuses as value (value)}<option {value}>{value}</option>{/each}
        </select>
        <input aria-label="Campus or academic cycle" class={fields} type="search" placeholder="Campus or academic cycle" bind:value={applicability} />
      </div>
    {/if}
    <ul class="divide-y divide-border-subtle rounded-xl border border-border-subtle bg-surface-card">
      {#each visibleReferences as row}
        {@const owner = get(row.owner)}
        {@const target = get(row.target)}
        <li class="grid gap-1 p-3 text-sm">
          <p><span class="font-medium">{owner?.title ?? row.owner.id}</span> ({domainLabels[row.owner.domain]}) → <span class="font-medium">{target?.title ?? row.target.id}</span> ({domainLabels[row.target.domain]})</p>
          <p class="text-xs text-ink-secondary">{row.kind} · {row.mechanism} · {row.status}{row.issue ? ' · ' + row.issue : ''}</p>
          {#if row.href}<p class="break-all text-xs text-ink-secondary">{row.href}</p>{/if}
          {#if [owner?.cycle, owner?.audience, target?.campus].some(Boolean)}
            <p class="text-xs text-ink-secondary">{[owner?.cycle, owner?.audience, target?.campus].filter(Boolean).join(' · ')}</p>
          {/if}
          <div class="flex flex-wrap gap-3">
            {#if owner && row.mechanism === 'Structured'}<a class={link} href={relationshipEditor(owner)}>Manage on owner</a>{/if}
            {#if owner}<a class={link} href={owner.editor}>Open originating editor</a>{/if}
            {#if target?.available}<a class={link} href={target.href}>View destination</a>{/if}
          </div>
        </li>
      {:else}
        <li class="p-4 text-sm text-ink-secondary">No references found.</li>
      {/each}
    </ul>
  </section>
</div>
