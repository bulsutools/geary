<script lang="ts">
  import AdminSelect from '#lib/components/admin/AdminSelect.svelte';
  import { Button } from 'bits-ui';
  import { normalizeCategory } from '../../data/categories';
  import { useUnsavedChangesGuard } from '#lib/unsaved-changes.svelte';
  import { getContext, untrack, type Snippet } from 'svelte';
  import { enhance } from '$app/forms';
  import { workspaceHeaderActions, type RegisterWorkspaceActions } from '#lib/components/admin/workspace-header';
  import { DOCUMENT_CATEGORIES, type DocumentCategoryMeta, type DocumentFrontmatter } from '#lib/document-schema';
  import type { CampusMapLocationOption } from '#lib/document-map-links';

  interface Props {
    mode: 'create' | 'edit';
    document: DocumentFrontmatter;
    mapLocations: CampusMapLocationOption[];
    categories?: readonly DocumentCategoryMeta[];
    saveAction?: string;
    errorMessage?: string | null;
    savedMessage?: string | null;
    headerAction?: Snippet;
  }

  const { mode, document: initialDoc, mapLocations, categories = DOCUMENT_CATEGORIES, errorMessage = null, savedMessage = null, saveAction = '?/save', headerAction }: Props = $props();

  const init = untrack(() => initialDoc);
  let slug = $state(init.slug);
  let slugManuallyEdited = $state(untrack(() => mode === 'edit' || Boolean(init.slug)));
  let isSubmitting = $state(false);
  let name = $state(init.name);
  let category = $state(init.category);
  let shortDescription = $state(init.shortDescription);
  let aliasesText = $state((init.aliases ?? []).join(', '));
  const todayManila = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(new Date());

  let fee = $state(init.summary?.fee ?? '');
  let processingTime = $state(init.summary?.processingTime ?? '');
  let summaryOfficeId = $state(init.summary?.issuingOfficeDirectoryRecordId);
  let issuingOfficeId = $state(init.issuingOffice?.directoryRecordId);
  let issuingOfficeChanged = $state(false);
  let issuingOfficeMapHref = $state(init.issuingOffice?.mapHref);
  let openOfficeCombo = $state<string | null>(null);
  let filterOfficeCombo = $state(false);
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
    structuredClone(initSources),
  );
  let additionalNotesMarkdown = $state(init.additionalNotesMarkdown ?? '');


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
              ...(issuingOfficeMapHref?.trim() ? { mapHref: issuingOfficeMapHref.trim() } : {}),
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
      updatedDate: todayManila,
      ...(initialDoc.legacyArticleSlug ? { legacyArticleSlug: initialDoc.legacyArticleSlug } : {}),
    }),
  );

  let savedSnapshot = $state(untrack(() => payloadJson));
  const isDirty = $derived(payloadJson !== savedSnapshot);
  useUnsavedChangesGuard(() => isDirty, { isBypassed: () => isSubmitting });

  function findMapLocationByName(name: string): CampusMapLocationOption | undefined {
    const q = name.trim().toLowerCase();
    if (!q) return undefined;
    return mapLocations.find((loc) => loc.name.toLowerCase() === q);
  }

  function changeIssuingOffice(name: string, loc?: CampusMapLocationOption) {
    const matched = loc ?? findMapLocationByName(name);
    issuingOfficeChanged = true;
    issuingOfficeId = undefined;
    officeName = matched ? matched.name : name;
    issuingOfficeMapHref = matched?.mapHref;
    summaryOffice = officeName;
    summaryOfficeId = undefined;
    if (matched) {
      officeLocation = [matched.buildingName, matched.floor].filter(Boolean).join(', ');
    }
  }

  function focusIssuingOffice() {
    const section = document.getElementById('issuing-office-section');
    section?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const input = document.getElementById('off-name') as HTMLInputElement | null;
    if (input) {
      window.setTimeout(() => input.focus({ preventScroll: true }), 180);
    }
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
    {#if headerAction}{@render headerAction()}{/if}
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
    <Button.Root
      type="submit"
      form={docFormId}
      class="inline-flex h-9 cursor-pointer items-center rounded-lg bg-brand-crimson-solid px-4 text-sm font-semibold text-white hover:bg-brand-crimson-hover"
    >
      {mode === 'create' ? 'Create document' : 'Save changes'}
    </Button.Root>
  </div>
{/snippet}

{#snippet officeSelect(id: string, label: string, _officeId: string | undefined, currentName: string | undefined, change: (name: string, loc?: CampusMapLocationOption) => void)}
  {@const isOpen = openOfficeCombo === id}
  {@const q = filterOfficeCombo ? (currentName ?? '').trim().toLowerCase() : ''}
  {@const options = q
    ? mapLocations.filter((loc) => loc.name.toLowerCase().includes(q) || loc.buildingName.toLowerCase().includes(q))
    : mapLocations}
  <div class="relative mt-1">
    <input
      {id}
      type="text"
      role="combobox"
      aria-label={label}
      aria-autocomplete="list"
      aria-expanded={isOpen && options.length > 0}
      aria-controls={id + '-listbox'}
      autocomplete="off"
      value={currentName ?? ''}
      placeholder="Type or select a campus location…"
      onfocus={() => {
        openOfficeCombo = id;
        filterOfficeCombo = false;
      }}
      oninput={(event) => {
        openOfficeCombo = id;
        filterOfficeCombo = true;
        change(event.currentTarget.value);
      }}
      onblur={() => {
        if (openOfficeCombo === id) openOfficeCombo = null;
      }}
      onkeydown={(event) => {
        if (event.key === 'Escape') {
          openOfficeCombo = null;
        }
      }}
      class="h-10 w-full min-w-0 rounded-lg border border-border-strong bg-canvas-paper pl-3 pr-9 text-sm text-ink-primary"
    />
    <Button.Root
      type="button"
      tabindex={-1}
      aria-label={`Toggle ${label} options`}
      onmousedown={(event: MouseEvent) => {
        event.preventDefault();
        openOfficeCombo = isOpen ? null : id;
        filterOfficeCombo = false;
      }}
      class="absolute inset-y-0 right-0 flex w-9 cursor-pointer items-center justify-center text-ink-muted hover:text-ink-primary"
    >
      <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" class={`h-4 w-4 transition-transform ${isOpen ? 'rotate-180' : ''}`}>
        <path d="m5 7.5 5 5 5-5" />
      </svg>
    </Button.Root>
    {#if isOpen && options.length > 0}
      <ul
        id={id + '-listbox'}
        role="listbox"
        class="geary-popover absolute left-0 right-0 top-full z-30 mt-1 max-h-56 overflow-y-auto rounded-lg border border-border-strong bg-surface-card py-1 shadow-lg [scrollbar-width:thin]"
      >
        {#each options as loc (loc.id)}
          <li role="presentation">
            <Button.Root
              type="button"
              role="option"
              aria-selected={currentName === loc.name}
              onmousedown={(event: MouseEvent) => {
                event.preventDefault();
                change(loc.name, loc);
                openOfficeCombo = null;
                filterOfficeCombo = false;
              }}
              class="flex w-full cursor-pointer flex-col items-start px-3 py-1.5 text-left text-sm text-ink-primary hover:bg-surface-subtle"
            >
              <span class="font-medium">{loc.name}</span>
              <span class="text-xs text-ink-muted">{loc.buildingName}{loc.floor ? ` · ${loc.floor}` : ''}</span>
            </Button.Root>
          </li>
        {/each}
      </ul>
    {/if}
  </div>
{/snippet}


<form id={docFormId} method="POST" action={saveAction} use:enhance={() => {
    const submitted = payloadJson;
    isSubmitting = true;
    return async ({ result, update }) => {
      try {
        if (result.type === 'success' || result.type === 'redirect') {
          savedSnapshot = submitted;
        }
        await update({ reset: false, navigate: false });
      } finally {
        isSubmitting = false;
      }
    };
  }} class="flex min-h-0 flex-1 flex-col">
  <input type="hidden" name="payloadJson" value={payloadJson} />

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
            oninput={() => {
              if (mode === 'create' && !slugManuallyEdited) {
                slug = normalizeCategory(name);
              }
            }}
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
            <AdminSelect label="Category" bind:value={category}
              options={Object.fromEntries(categories.map((cat) => [cat.slug, cat.title]))}
              class="cursor-pointer rounded-md border border-border-subtle bg-surface-card px-2 py-1 text-xs font-medium text-ink-primary" />
          </label>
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
            <span class="block text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Issuing Office</span>
            <Button.Root
              type="button"
              id="doc-sum-office"
              aria-label="Edit issuing office"
              onclick={focusIssuingOffice}
              class="mt-1.5 flex min-h-9 w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-transparent px-1 text-left text-sm font-semibold text-ink-primary hover:border-border-subtle hover:bg-canvas-paper focus-visible:outline-2 focus-visible:outline-brand-crimson"
            >
              <span class={officeName.trim() || summaryOffice.trim() ? 'truncate' : 'truncate font-normal text-ink-muted/70'}>
                {officeName.trim() || summaryOffice.trim() || 'Click to set issuing office'}
              </span>
              <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" class="size-4 shrink-0 text-ink-muted">
                <path d="m6 8 4 4 4-4" />
              </svg>
            </Button.Root>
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
          <Button.Root
            type="button"
            onclick={() => (requirements = [...requirements, { group: '', note: '', items: [{ label: '' }] }])}
            class="cursor-pointer rounded-lg border border-border-subtle px-2.5 py-1 text-xs font-medium text-brand-crimson hover:border-brand-crimson"
          >
            + Add group
          </Button.Root>
        </div>
        <div class="divide-y divide-border-subtle rounded-xl border border-border-subtle bg-surface-card">
          {#each requirements as group, gIdx (gIdx)}
            <div class="space-y-3 p-5">
              <div class="flex items-center gap-2">
                <input type="text" bind:value={group.group} placeholder="Group title (optional, e.g. Base requirements)" class="h-8 flex-1 rounded border border-transparent bg-transparent px-1 text-xs font-semibold uppercase tracking-wide text-ink-secondary placeholder:normal-case placeholder:font-normal placeholder:text-ink-muted/60 hover:border-border-subtle focus:border-brand-crimson focus:bg-canvas-paper focus:outline-none" />
                <Button.Root type="button" onclick={() => (requirements = requirements.filter((_, i) => i !== gIdx))} class="cursor-pointer text-xs text-brand-crimson hover:underline">Remove</Button.Root>
              </div>
              <ul class="space-y-2">
                {#each group.items as item, iIdx (iIdx)}
                  <li class="flex flex-wrap items-center gap-2">
                    <span aria-hidden="true" class="size-1.5 shrink-0 rounded-full bg-brand-crimson"></span>
                    <input type="text" bind:value={item.label} placeholder="Requirement item" class="h-9 min-w-[180px] flex-1 rounded border border-transparent bg-transparent px-2 text-sm text-ink-primary placeholder:text-ink-muted/60 hover:border-border-subtle focus:border-brand-crimson focus:bg-canvas-paper focus:outline-none" />
                    <input type="text" bind:value={item.quantity} placeholder="Qty" class="h-8 w-20 rounded border border-border-subtle bg-canvas-paper px-2 text-xs text-ink-primary" />
                    <input type="text" bind:value={item.note} placeholder="Note" class="h-8 w-32 rounded border border-border-subtle bg-canvas-paper px-2 text-xs text-ink-primary" />
                    <Button.Root type="button" aria-label="Remove requirement" onclick={() => (group.items = group.items.filter((_, idx) => idx !== iIdx))} class="cursor-pointer px-1 text-sm text-ink-muted hover:text-brand-crimson">×</Button.Root>
                  </li>
                {/each}
              </ul>
              <Button.Root
                type="button"
                onclick={() => (group.items = [...group.items, { label: '' }])}
                class="cursor-pointer text-xs font-medium text-brand-crimson hover:underline"
              >
                + Add item
              </Button.Root>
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
          <Button.Root
            type="button"
            onclick={() => (steps = [...steps, { title: '', instructions: '' }])}
            class="cursor-pointer rounded-lg border border-border-subtle px-2.5 py-1 text-xs font-medium text-brand-crimson hover:border-brand-crimson"
          >
            + Add step
          </Button.Root>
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
                  <Button.Root type="button" onclick={() => (steps = steps.filter((_, i) => i !== sIdx))} class="cursor-pointer text-xs text-brand-crimson hover:underline">Remove</Button.Root>
                </div>
                <textarea rows="2" bind:value={step.instructions} placeholder="Step instructions" class="w-full rounded border border-transparent bg-transparent px-1 py-1 text-sm leading-relaxed text-ink-secondary placeholder:text-ink-muted/60 hover:border-border-subtle focus:border-brand-crimson focus:bg-canvas-paper focus:outline-none"></textarea>
                <div class="max-w-sm">
                  {@render officeSelect(`step-office-${sIdx}`, `Step ${sIdx + 1} office`, step.officeDirectoryRecordId, step.office, (name, loc) => {
                    const matched = loc ?? findMapLocationByName(name);
                    step.officeDirectoryRecordId = undefined;
                    step.office = matched ? matched.name : name;
                    step.officeMapHref = matched?.mapHref;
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
      <section id="issuing-office-section" class="scroll-mt-6 space-y-3">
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
          <Button.Root
            type="button"
            onclick={() => (sources = [...sources, { label: '', url: '' }])}
            class="cursor-pointer rounded-lg border border-border-subtle px-2.5 py-1 text-xs font-medium text-brand-crimson hover:border-brand-crimson"
          >
            + Add source
          </Button.Root>
        </div>
        <div class="space-y-2.5 rounded-xl border border-border-subtle bg-surface-card p-5">
          {#each sources as source, idx (idx)}
            <div class="flex flex-col gap-2 sm:flex-row sm:items-center">
              <input type="text" bind:value={source.label} placeholder="Source label" class="h-9 flex-1 rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-brand-crimson placeholder:text-ink-muted/60" />
              <input type="url" bind:value={source.url} placeholder="https://..." class="h-9 flex-1 rounded-lg border border-border-strong bg-canvas-paper px-3 text-xs text-ink-primary" />
                <Button.Root type="button" aria-label="Remove source" onclick={() => (sources = sources.filter((_, i) => i !== idx))} class="cursor-pointer px-1 text-sm text-ink-muted hover:text-brand-crimson">×</Button.Root>
            </div>
          {/each}
        </div>
      </section>

      <!-- FAQs -->
      <section class="space-y-3">
        <div class="flex items-center justify-between gap-2">
          <h2 class="font-heading text-lg font-bold text-ink-primary">FAQs</h2>
          <Button.Root
            type="button"
            onclick={() => (faqs = [...faqs, { question: '', answer: '' }])}
            class="cursor-pointer rounded-lg border border-border-subtle px-2.5 py-1 text-xs font-medium text-brand-crimson hover:border-brand-crimson"
          >
            + Add FAQ
          </Button.Root>
        </div>
        {#each faqs as faq, fIdx (fIdx)}
          <div class="space-y-2 rounded-xl border border-border-subtle bg-surface-card p-5">
            <div class="flex items-center gap-2">
              <input type="text" bind:value={faq.question} placeholder="Question" class="h-9 flex-1 rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm font-medium text-ink-primary" />
              <Button.Root type="button" onclick={() => (faqs = faqs.filter((_, i) => i !== fIdx))} class="cursor-pointer text-xs text-brand-crimson hover:underline">Remove</Button.Root>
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
            <input id="doc-slug" type="text" bind:value={slug} oninput={() => { slugManuallyEdited = true; }} readonly={mode === 'edit'} required class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary read-only:opacity-70" />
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



