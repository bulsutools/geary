<script lang="ts">
  import DirectoryRelationships from './DirectoryRelationships.svelte';
  import { getContext, untrack } from 'svelte';
  import { enhance } from '$app/forms';
  import { workspaceHeaderActions, type RegisterWorkspaceActions } from '#lib/components/admin/workspace-header';
  import { DOCUMENT_CATEGORIES, type DocumentFrontmatter } from '#lib/document-schema';
  import type { DocumentOfficeOption } from '#lib/document-map-links';
  import { getArticleFreshness } from '#lib/freshness';

  interface Props {
    mode: 'create' | 'edit';
    document: DocumentFrontmatter;
    verifierName: string | null;
    offices: DocumentOfficeOption[];
    saveAction?: string;
    verifyAction?: string;
    errorMessage?: string | null;
    savedMessage?: string | null;
  }

  const { mode, document: initialDoc, offices, verifierName, errorMessage = null, savedMessage = null, saveAction = '?/save', verifyAction = '?/verifyToday' }: Props = $props();

  const init = untrack(() => initialDoc);
  let slug = $state(init.slug);
  let name = $state(init.name);
  let category = $state(init.category);
  let shortDescription = $state(init.shortDescription);
  let aliasesText = $state((init.aliases ?? []).join(', '));
  let updatedDate = $state(init.updatedDate);

  let fee = $state(init.summary?.fee ?? '');
  let processingTime = $state(init.summary?.processingTime ?? '');
  let summaryOfficeId = $state(init.summary?.issuingOfficeDirectoryRecordId);
  let issuingOfficeId = $state(init.issuingOffice?.directoryRecordId);
  let issuingOfficeChanged = $state(false);
  let summaryOffice = $state(init.summary?.issuingOffice ?? '');

  let officeName = $state(init.issuingOffice?.name ?? '');
  let officeCampus = $state(init.issuingOffice?.campus ?? '');
  let officeLocation = $state(init.issuingOffice?.location ?? '');
  let officeHours = $state(init.issuingOffice?.hours ?? '');
  let officeContact = $state(init.issuingOffice?.contact ?? '');

  let requirements = $state(structuredClone(init.requirements ?? []));
  let steps = $state(structuredClone(init.steps ?? []));
  let faqs = $state(structuredClone(init.faqs ?? []));
  const notices = $state(structuredClone(init.notices ?? []));
  const initSources = init.sources ?? [];
  let sources = $state(
    structuredClone(initSources.length > 0 ? initSources : [{ label: '', url: '' }]),
  );
  let additionalNotesMarkdown = $state(init.additionalNotesMarkdown ?? '');

  let verifiedToggle = $state(Boolean(init.verifiedBy));

  const freshness = $derived(
    getArticleFreshness({
      updatedDate: new Date(updatedDate || new Date().toISOString().slice(0, 10)),
      category: 'documents',
      body: '',
      freshnessMode: 'time-sensitive',
    }),
  );

  const payloadJson = $derived(
    JSON.stringify({
      slug: slug.trim(),
      name: name.trim(),
      category,
      shortDescription: shortDescription.trim(),
      aliases: aliasesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      ...(fee.trim() || processingTime.trim() || summaryOffice.trim()
        ? {
            summary: {
              ...(fee.trim() ? { fee: fee.trim() } : {}),
              ...(processingTime.trim() ? { processingTime: processingTime.trim() } : {}),
              ...(summaryOffice.trim() ? { issuingOffice: summaryOffice.trim(), issuingOfficeDirectoryRecordId: summaryOfficeId } : {}),
            },
          }
        : {}),
      ...(officeName.trim()
        ? {
            issuingOffice: {
              ...(!issuingOfficeChanged && init.issuingOffice?.id ? { id: init.issuingOffice.id } : {}),
              directoryRecordId: issuingOfficeId,
              ...(!issuingOfficeChanged && init.issuingOffice?.mapHref ? { mapHref: init.issuingOffice.mapHref } : {}),
              name: officeName.trim(),
              ...(officeCampus.trim() ? { campus: officeCampus.trim() } : {}),
              ...(officeLocation.trim() ? { location: officeLocation.trim() } : {}),
              ...(officeHours.trim() ? { hours: officeHours.trim() } : {}),
              ...(officeContact.trim() ? { contact: officeContact.trim() } : {}),
            },
          }
        : {}),
      requirements: requirements
        .map((g) => ({
          ...(g.group?.trim() ? { group: g.group.trim() } : {}),
          ...(g.note?.trim() ? { note: g.note.trim() } : {}),
          items: g.items
            .filter((i) => i.label.trim())
            .map((i) => ({
              label: i.label.trim(),
              ...(i.quantity?.trim() ? { quantity: i.quantity.trim() } : {}),
              ...(i.note?.trim() ? { note: i.note.trim() } : {}),
            })),
        }))
        .filter((g) => g.items.length > 0),
      steps: steps
        .filter((s) => s.title.trim() && s.instructions.trim())
        .map((s) => ({
          ...s,
          title: s.title.trim(),
          instructions: s.instructions.trim(),
          ...(s.office?.trim() ? { office: s.office.trim() } : {}),
          ...(s.officeMapHref?.trim() ? { officeMapHref: s.officeMapHref.trim() } : {}),
        })),
      resources: initialDoc.resources ?? [],
      notices: notices.filter((n) => n.text.trim()),
      faqs: faqs.filter((f) => f.question.trim() && f.answer.trim()),
      ...(additionalNotesMarkdown.trim()
        ? { additionalNotesMarkdown: additionalNotesMarkdown.trim() }
        : {}),
      sources: sources
        .filter((s) => s.label.trim())
        .map((s) => ({
          label: s.label.trim(),
          ...(s.url?.trim() ? { url: s.url.trim() } : {}),
        })),
      updatedDate: updatedDate.trim() || new Date().toISOString().slice(0, 10),
      ...(initialDoc.legacyArticleSlug ? { legacyArticleSlug: initialDoc.legacyArticleSlug } : {}),
    }),
  );

  const verificationAction = $derived.by(() => {
    const hadVerification = Boolean(initialDoc.verifiedBy);
    if (verifiedToggle && !hadVerification) return 'verify';
    if (!verifiedToggle && hadVerification) return 'clear';
    return 'unchanged';
  });
  function changeIssuingOffice(office: DocumentOfficeOption | undefined) {
    issuingOfficeChanged = true;
    issuingOfficeId = office?.id;
    officeName = office?.name ?? '';
    officeCampus = office?.campus ?? '';
    officeLocation = '';
    officeHours = '';
    officeContact = '';
  }

  const docFormId = 'admin-document-form';
  const registerHeader = getContext<RegisterWorkspaceActions>(workspaceHeaderActions);
  $effect(() => {
    const headerTitle = mode === 'create' ? 'New Document' : 'Edit Document';
    return registerHeader(documentHeaderActions, undefined, { title: headerTitle, backHref: '/admin/documents' });
  });
</script>

{#snippet documentHeaderActions()}
  <div class="flex items-center gap-2">
    {#if mode === 'edit'}
      <a
        href={`/documents/${slug}`}
        target="_blank"
        rel="noopener noreferrer"
        class="inline-flex h-9 items-center rounded-lg border border-border-subtle px-3 text-xs font-medium text-ink-secondary hover:border-brand-crimson hover:text-brand-crimson"
      >
        View public
      </a>
    {/if}
    <button
      type="submit"
      form={docFormId}
      class="inline-flex h-9 cursor-pointer items-center rounded-lg bg-brand-crimson-solid px-4 text-sm font-semibold text-white hover:bg-brand-crimson-hover"
    >
      {mode === 'create' ? 'Create document' : 'Save changes'}
    </button>
  </div>
{/snippet}

{#snippet officeSelect(id: string, label: string, officeId: string | undefined, currentName: string | undefined, change: (office: DocumentOfficeOption | undefined) => void)}
  {@const known = offices.some((office) => office.id === officeId)}
  <select {id} aria-label={label} value={known ? officeId : currentName ? '__saved' : ''}
    onchange={(event) => change(offices.find((office) => office.id === event.currentTarget.value))}
    class="mt-1 h-10 w-full min-w-0 rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary">
    <option value="">No office</option>
    {#if !known && currentName}<option value="__saved" disabled>{currentName} (saved label)</option>{/if}
    {#each offices as office (office.id)}
      <option value={office.id}>{office.name}{office.campus ? ` · ${office.campus}` : ''}</option>
    {/each}
  </select>
{/snippet}


<form id={docFormId} method="POST" action={saveAction} use:enhance={() => async ({ update }) => update({ reset: false })} class="flex min-h-0 flex-1 flex-col">
  <input type="hidden" name="payloadJson" value={payloadJson} />
  <input type="hidden" name="verificationAction" value={verificationAction} />

  {#if errorMessage}
    <p role="alert" class="mt-3 shrink-0 rounded-lg border border-brand-crimson/30 bg-brand-crimson-wash px-4 py-2 text-sm text-brand-crimson">
      {errorMessage}
    </p>
  {/if}
  {#if savedMessage}
    <p role="status" class="mt-3 shrink-0 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-700 [.dark_&]:text-emerald-300">
      {savedMessage}
    </p>
  {/if}

  <div class="mt-4 min-h-0 flex-1 overflow-y-auto pr-2 [scrollbar-width:thin]">
    <div class="mx-auto max-w-3xl space-y-8 pb-8">
      <!-- Hero Header (mirrors public document page) -->
      <header class="space-y-3">
        <div>
          <label for="doc-name" class="sr-only">Document Name</label>
          <input
            id="doc-name"
            type="text"
            bind:value={name}
            required
            placeholder="Document Name"
            class="w-full rounded-lg border border-transparent bg-transparent px-1 py-0.5 font-heading text-3xl font-bold tracking-tight text-ink-primary placeholder:text-ink-muted/60 hover:border-border-subtle focus:border-brand-crimson focus:bg-surface-card focus:outline-none sm:text-4xl"
          />
        </div>

        <div>
          <label for="doc-desc" class="sr-only">Short Description</label>
          <textarea
            id="doc-desc"
            rows="2"
            bind:value={shortDescription}
            required
            placeholder="Short description of this document..."
            class="w-full resize-y rounded-lg border border-transparent bg-transparent px-1 py-1 text-base leading-relaxed text-ink-secondary placeholder:text-ink-muted/60 hover:border-border-subtle focus:border-brand-crimson focus:bg-surface-card focus:outline-none"
          ></textarea>
        </div>

        <div class="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border-subtle pb-4 text-xs text-ink-muted">
          <label class="inline-flex items-center gap-1.5">
            <span>Category:</span>
            <select
              id="doc-category"
              aria-label="Category"
              bind:value={category}
              class="cursor-pointer rounded-md border border-border-subtle bg-surface-card px-2 py-1 text-xs font-medium text-ink-primary hover:border-brand-crimson focus:border-brand-crimson focus:outline-none"
            >
              {#each DOCUMENT_CATEGORIES as cat (cat.slug)}
                <option value={cat.slug}>{cat.title}</option>
              {/each}
            </select>
          </label>
          <label class="inline-flex items-center gap-1.5">
            <span>Last Updated:</span>
            <input
              id="doc-updated"
              type="date"
              bind:value={updatedDate}
              class="rounded border border-border-subtle bg-surface-card px-2 py-1 text-xs text-ink-primary"
            />
          </label>
          <span class="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold {freshness.status === 'current' ? 'bg-emerald-500/15 text-emerald-700 [.dark_&]:text-emerald-300' : freshness.status === 'aging' ? 'bg-amber-500/15 text-amber-700 [.dark_&]:text-amber-300' : 'bg-brand-crimson-wash text-brand-crimson'}">
            {freshness.score}% fresh
          </span>
          {#if mode === 'edit'}
            <button
              type="submit"
              formaction={verifyAction}
              class="cursor-pointer rounded-md border border-brand-crimson/40 bg-brand-crimson-wash px-2.5 py-1 text-[11px] font-semibold text-brand-crimson hover:bg-brand-crimson-solid hover:text-white transition-colors"
            >
              Confirm updated today
            </button>
          {/if}
          {#if verifierName}
            <label class="inline-flex cursor-pointer items-center gap-1.5 text-xs text-ink-secondary">
              <input type="checkbox" bind:checked={verifiedToggle} class="h-3.5 w-3.5 accent-brand-crimson" />
              <span>Verified by <strong class="text-ink-primary">{verifierName}</strong></span>
            </label>
          {:else}
            <a href="/admin/account" class="text-[11px] text-brand-crimson hover:underline">Add name to verify</a>
          {/if}
        </div>
      </header>

      <!-- Document Details (3-column summary card mirroring public page) -->
      <section class="space-y-3">
        <h2 class="flex items-center gap-2 font-heading text-lg font-bold text-ink-primary">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="h-4.5 w-4.5 text-brand-crimson">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6M8 13h8M8 17h5" />
          </svg>
          <span>Document Details</span>
        </h2>
        <div class="grid grid-cols-1 gap-4 rounded-xl border border-border-subtle bg-surface-card p-5 sm:grid-cols-3">
          <div>
            <label for="doc-fee" class="block text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Processing Fee</label>
            <input id="doc-fee" type="text" bind:value={fee} placeholder="₱25 per copy" class="mt-1.5 h-9 w-full rounded-lg border border-transparent bg-transparent px-1 text-sm font-semibold text-ink-primary placeholder:font-normal placeholder:text-ink-muted/60 hover:border-border-subtle focus:border-brand-crimson focus:bg-canvas-paper focus:outline-none" />
          </div>
          <div>
            <label for="doc-time" class="block text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Processing Time</label>
            <input id="doc-time" type="text" bind:value={processingTime} placeholder="~5 mins" class="mt-1.5 h-9 w-full rounded-lg border border-transparent bg-transparent px-1 text-sm font-semibold text-ink-primary placeholder:font-normal placeholder:text-ink-muted/60 hover:border-border-subtle focus:border-brand-crimson focus:bg-canvas-paper focus:outline-none" />
          </div>
          <div>
            <label for="doc-sum-office" class="block text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Issuing Office</label>
            {@render officeSelect('doc-sum-office', 'Summary office', summaryOfficeId, summaryOffice, (office) => {
              summaryOfficeId = office?.id;
              summaryOffice = office?.name ?? '';
            })}
          </div>
        </div>
      </section>

      <!-- Requirements card -->
      <section class="space-y-3">
        <div class="flex items-center justify-between gap-2">
          <h2 class="flex items-center gap-2 font-heading text-lg font-bold text-ink-primary">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="h-4.5 w-4.5 text-brand-crimson">
              <rect x="4" y="4" width="16" height="16" rx="2" /><path d="m9 12 2 2 4-4" />
            </svg>
            <span>Requirements</span>
          </h2>
          <button
            type="button"
            onclick={() => (requirements = [...requirements, { group: '', note: '', items: [{ label: '' }] }])}
            class="cursor-pointer rounded-lg border border-border-subtle px-2.5 py-1 text-xs font-medium text-brand-crimson hover:border-brand-crimson"
          >
            + Add group
          </button>
        </div>
        <div class="divide-y divide-border-subtle rounded-xl border border-border-subtle bg-surface-card">
          {#each requirements as group, gIdx (gIdx)}
            <div class="space-y-3 p-5">
              <div class="flex items-center gap-2">
                <input type="text" bind:value={group.group} placeholder="Group title (optional, e.g. Base requirements)" class="h-8 flex-1 rounded border border-transparent bg-transparent px-1 text-xs font-semibold uppercase tracking-wide text-ink-secondary placeholder:normal-case placeholder:font-normal placeholder:text-ink-muted/60 hover:border-border-subtle focus:border-brand-crimson focus:bg-canvas-paper focus:outline-none" />
                <button type="button" onclick={() => (requirements = requirements.filter((_, i) => i !== gIdx))} class="cursor-pointer text-xs text-brand-crimson hover:underline">Remove</button>
              </div>
              <ul class="space-y-2">
                {#each group.items as item, iIdx (iIdx)}
                  <li class="flex flex-wrap items-center gap-2">
                    <span aria-hidden="true" class="size-1.5 shrink-0 rounded-full bg-brand-crimson"></span>
                    <input type="text" bind:value={item.label} placeholder="Requirement item" class="h-9 min-w-[180px] flex-1 rounded border border-transparent bg-transparent px-2 text-sm text-ink-primary placeholder:text-ink-muted/60 hover:border-border-subtle focus:border-brand-crimson focus:bg-canvas-paper focus:outline-none" />
                    <input type="text" bind:value={item.quantity} placeholder="Qty" class="h-8 w-20 rounded border border-border-subtle bg-canvas-paper px-2 text-xs text-ink-primary" />
                    <input type="text" bind:value={item.note} placeholder="Note" class="h-8 w-32 rounded border border-border-subtle bg-canvas-paper px-2 text-xs text-ink-primary" />
                    <button type="button" aria-label="Remove requirement" onclick={() => (group.items = group.items.filter((_, idx) => idx !== iIdx))} class="cursor-pointer px-1 text-sm text-ink-muted hover:text-brand-crimson">×</button>
                  </li>
                {/each}
              </ul>
              <button
                type="button"
                onclick={() => (group.items = [...group.items, { label: '' }])}
                class="cursor-pointer text-xs font-medium text-brand-crimson hover:underline"
              >
                + Add item
              </button>
            </div>
          {:else}
            <p class="p-5 text-sm text-ink-muted">No requirements yet. Click "+ Add group" to add one.</p>
          {/each}
        </div>
      </section>

      <!-- Request Procedure (numbered step cards mirroring public page) -->
      <section class="space-y-3">
        <div class="flex items-center justify-between gap-2">
          <h2 class="flex items-center gap-2 font-heading text-lg font-bold text-ink-primary">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="h-4.5 w-4.5 text-brand-crimson">
              <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
            </svg>
            <span>Request Procedure</span>
          </h2>
          <button
            type="button"
            onclick={() => (steps = [...steps, { title: '', instructions: '' }])}
            class="cursor-pointer rounded-lg border border-border-subtle px-2.5 py-1 text-xs font-medium text-brand-crimson hover:border-brand-crimson"
          >
            + Add step
          </button>
        </div>
        <div class="space-y-3">
          {#each steps as step, sIdx (sIdx)}
            <div class="flex gap-3.5 rounded-xl border border-border-subtle bg-surface-card p-5">
              <span class="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-crimson-wash text-xs font-bold text-brand-crimson">
                {sIdx + 1}
              </span>
              <div class="min-w-0 flex-1 space-y-2">
                <div class="flex items-center gap-2">
                  <input type="text" bind:value={step.title} placeholder="Step title" class="h-8 flex-1 rounded border border-transparent bg-transparent px-1 text-sm font-bold text-ink-primary placeholder:font-normal placeholder:text-ink-muted/60 hover:border-border-subtle focus:border-brand-crimson focus:bg-canvas-paper focus:outline-none" />
                  <button type="button" onclick={() => (steps = steps.filter((_, i) => i !== sIdx))} class="cursor-pointer text-xs text-brand-crimson hover:underline">Remove</button>
                </div>
                <textarea rows="2" bind:value={step.instructions} placeholder="Step instructions" class="w-full rounded border border-transparent bg-transparent px-1 py-1 text-sm leading-relaxed text-ink-secondary placeholder:text-ink-muted/60 hover:border-border-subtle focus:border-brand-crimson focus:bg-canvas-paper focus:outline-none"></textarea>
                <div class="max-w-sm">
                  {@render officeSelect(`step-office-${sIdx}`, `Step ${sIdx + 1} office`, step.officeDirectoryRecordId, step.office, (office) => {
                    step.officeDirectoryRecordId = office?.id;
                    step.office = office?.name;
                    step.officeMapHref = undefined;
                  })}
                </div>
              </div>
            </div>
          {:else}
            <p class="rounded-xl border border-border-subtle bg-surface-card p-5 text-sm text-ink-muted">No steps yet. Click "+ Add step" to add one.</p>
          {/each}
        </div>
      </section>

      <!-- Issuing Office card -->
      <section class="space-y-3">
        <h2 class="flex items-center gap-2 font-heading text-lg font-bold text-ink-primary">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="h-4.5 w-4.5 text-brand-crimson">
            <path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-4h6v4" />
          </svg>
          <span>Issuing Office</span>
        </h2>
        <div class="space-y-4 rounded-xl border border-border-subtle bg-surface-card p-5">
          <div>
            <label for="off-name" class="block text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Office</label>
            {@render officeSelect('off-name', 'Issuing office', issuingOfficeId, officeName, changeIssuingOffice)}
          </div>
          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label for="off-campus" class="block text-xs font-medium text-ink-secondary">Campus</label>
              <input id="off-campus" type="text" bind:value={officeCampus} placeholder="Main Campus" class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
            </div>
            <div>
              <label for="off-loc" class="block text-xs font-medium text-ink-secondary">Location</label>
              <input id="off-loc" type="text" bind:value={officeLocation} class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
            </div>
            <div>
              <label for="off-hours" class="block text-xs font-medium text-ink-secondary">Hours</label>
              <input id="off-hours" type="text" bind:value={officeHours} class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
            </div>
            <div>
              <label for="off-contact" class="block text-xs font-medium text-ink-secondary">Contact</label>
              <input id="off-contact" type="text" bind:value={officeContact} class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
            </div>
          </div>
        </div>
      </section>

      <!-- Sources card -->
      <section class="space-y-3">
        <div class="flex items-center justify-between gap-2">
          <h2 class="flex items-center gap-2 font-heading text-lg font-bold text-ink-primary">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="h-4.5 w-4.5 text-brand-crimson">
              <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
            </svg>
            <span>Sources</span>
          </h2>
          <button
            type="button"
            onclick={() => (sources = [...sources, { label: '', url: '' }])}
            class="cursor-pointer rounded-lg border border-border-subtle px-2.5 py-1 text-xs font-medium text-brand-crimson hover:border-brand-crimson"
          >
            + Add source
          </button>
        </div>
        <div class="space-y-2.5 rounded-xl border border-border-subtle bg-surface-card p-5">
          {#each sources as source, idx (idx)}
            <div class="flex flex-col gap-2 sm:flex-row sm:items-center">
              <input type="text" bind:value={source.label} placeholder="Source label" class="h-9 flex-1 rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-brand-crimson placeholder:text-ink-muted/60" />
              <input type="url" bind:value={source.url} placeholder="https://..." class="h-9 flex-1 rounded-lg border border-border-strong bg-canvas-paper px-3 text-xs text-ink-primary" />
              {#if sources.length > 1}
                <button type="button" aria-label="Remove source" onclick={() => (sources = sources.filter((_, i) => i !== idx))} class="cursor-pointer px-1 text-sm text-ink-muted hover:text-brand-crimson">×</button>
              {/if}
            </div>
          {/each}
        </div>
      </section>

      <!-- FAQs -->
      <section class="space-y-3">
        <div class="flex items-center justify-between gap-2">
          <h2 class="font-heading text-lg font-bold text-ink-primary">FAQs</h2>
          <button
            type="button"
            onclick={() => (faqs = [...faqs, { question: '', answer: '' }])}
            class="cursor-pointer rounded-lg border border-border-subtle px-2.5 py-1 text-xs font-medium text-brand-crimson hover:border-brand-crimson"
          >
            + Add FAQ
          </button>
        </div>
        {#each faqs as faq, fIdx (fIdx)}
          <div class="space-y-2 rounded-xl border border-border-subtle bg-surface-card p-5">
            <div class="flex items-center gap-2">
              <input type="text" bind:value={faq.question} placeholder="Question" class="h-9 flex-1 rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm font-medium text-ink-primary" />
              <button type="button" onclick={() => (faqs = faqs.filter((_, i) => i !== fIdx))} class="cursor-pointer text-xs text-brand-crimson hover:underline">Remove</button>
            </div>
            <textarea rows="2" bind:value={faq.answer} placeholder="Answer (Markdown supported)" class="w-full rounded-lg border border-border-strong bg-canvas-paper p-3 text-sm text-ink-primary"></textarea>
          </div>
        {/each}
      </section>

      <!-- Additional Notes & Metadata -->
      <section class="space-y-4 rounded-xl border border-border-subtle bg-surface-card p-5">
        <h2 class="font-heading text-base font-bold text-ink-primary">Additional Notes & Metadata</h2>
        <div>
          <label for="doc-notes" class="block text-xs font-medium text-ink-secondary">Additional Notes (Markdown)</label>
          <textarea id="doc-notes" rows="3" bind:value={additionalNotesMarkdown} class="mt-1 w-full rounded-lg border border-border-strong bg-canvas-paper p-3 text-xs text-ink-primary"></textarea>
        </div>
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label for="doc-slug" class="block text-xs font-medium text-ink-secondary">Slug</label>
            <input id="doc-slug" type="text" bind:value={slug} readonly={mode === 'edit'} required class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary read-only:opacity-70" />
          </div>
          <div>
            <label for="doc-aliases" class="block text-xs font-medium text-ink-secondary">Aliases (comma-separated)</label>
            <input id="doc-aliases" type="text" bind:value={aliasesText} class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
          </div>
        </div>
      </section>
    </div>
  </div>
</form>

{#if mode === 'edit'}
  <div class="mx-auto mt-6 w-full max-w-3xl shrink-0">
    <DirectoryRelationships entityId={'document:' + init.slug} />
  </div>
{/if}
