<script lang="ts">
  import AdminRelationshipLink from '#lib/components/AdminRelationshipLink.svelte';
  import { untrack } from 'svelte';
  import { enhance } from '$app/forms';
  import { DOCUMENT_CATEGORIES, type DocumentFrontmatter } from '#lib/document-schema';
  import { getArticleFreshness } from '#lib/freshness';

  interface Props {
    mode: 'create' | 'edit';
    document: DocumentFrontmatter;
    verifierName: string | null;
    errorMessage?: string | null;
    savedMessage?: string | null;
  }

  const { mode, document: initialDoc, verifierName, errorMessage = null, savedMessage = null }: Props = $props();

  const init = untrack(() => initialDoc);
  let slug = $state(init.slug);
  let name = $state(init.name);
  let category = $state(init.category);
  let shortDescription = $state(init.shortDescription);
  let aliasesText = $state((init.aliases ?? []).join(', '));
  let updatedDate = $state(init.updatedDate);

  let fee = $state(init.summary?.fee ?? '');
  let processingTime = $state(init.summary?.processingTime ?? '');
  let summaryOffice = $state(init.summary?.issuingOffice ?? '');

  const officeDirectoryRecordId = init.issuingOffice?.directoryRecordId ?? '';
  let officeName = $state(init.issuingOffice?.name ?? '');
  let officeCampus = $state(init.issuingOffice?.campus ?? '');
  let officeLocation = $state(init.issuingOffice?.location ?? '');
  let officeHours = $state(init.issuingOffice?.hours ?? '');
  let officeContact = $state(init.issuingOffice?.contact ?? '');
  let officeMapHref = $state(init.issuingOffice?.mapHref ?? '');

  let requirements = $state(structuredClone(init.requirements ?? []));
  let steps = $state(structuredClone(init.steps ?? []));
  let resources = $state(structuredClone(init.resources ?? []));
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
              ...(summaryOffice.trim() ? { issuingOffice: summaryOffice.trim() } : {}),
            },
          }
        : {}),
      ...(officeName.trim()
        ? {
            issuingOffice: {
              name: officeName.trim(),
              ...(init.issuingOffice?.id ? { id: init.issuingOffice.id } : {}),
              ...(officeDirectoryRecordId.trim() ? { directoryRecordId: officeDirectoryRecordId.trim() } : {}),
              ...(officeCampus.trim() ? { campus: officeCampus.trim() } : {}),
              ...(officeLocation.trim() ? { location: officeLocation.trim() } : {}),
              ...(officeHours.trim() ? { hours: officeHours.trim() } : {}),
              ...(officeContact.trim() ? { contact: officeContact.trim() } : {}),
              ...(officeMapHref.trim() ? { mapHref: officeMapHref.trim() } : {}),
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
          title: s.title.trim(),
          instructions: s.instructions.trim(),
          ...(s.office?.trim() ? { office: s.office.trim() } : {}),
          ...(s.officeMapHref?.trim() ? { officeMapHref: s.officeMapHref.trim() } : {}),
          ...(s.notice ? { notice: s.notice } : {}),
          ...(s.links ? { links: s.links.filter((item) => item.label.trim() && item.href.trim()) } : {}),
        })),
      resources: resources.filter((item) => item.label.trim() && item.href.trim()),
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
</script>

<form method="POST" action="?/save" use:enhance class="flex min-h-0 flex-1 flex-col">
  <input type="hidden" name="payloadJson" value={payloadJson} />
  <input type="hidden" name="verificationAction" value={verificationAction} />

  <header class="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
    <div class="flex min-w-0 items-center gap-3">
      <a href="/admin/documents" class="text-sm font-medium text-ink-secondary hover:text-brand-crimson">
        ← Documents
      </a>
      <h1 class="truncate font-heading text-xl font-bold text-ink-primary">
        {name.trim() || (mode === 'create' ? 'New Document' : 'Edit Document')}
      </h1>
    </div>

    <div class="flex flex-wrap items-center gap-2.5">
      {#if mode === 'edit'}<AdminRelationshipLink domain="document" id={initialDoc.slug} />{/if}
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
        class="inline-flex h-9 cursor-pointer items-center rounded-lg bg-brand-crimson-solid px-4 text-sm font-semibold text-white hover:bg-brand-crimson-hover"
      >
        {mode === 'create' ? 'Create document' : 'Save changes'}
      </button>
    </div>
  </header>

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

  <div class="mt-4 min-h-0 flex-1 overflow-y-auto pr-1 [scrollbar-width:thin]">
    <div class="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <div class="space-y-6 lg:col-span-2">
        <section class="rounded-xl border border-border-subtle bg-surface-card p-5 space-y-4">
          <h2 class="font-heading text-base font-bold text-ink-primary">Identity & Summary</h2>
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label for="doc-name" class="block text-xs font-medium text-ink-secondary">Document Name</label>
              <input id="doc-name" type="text" bind:value={name} required class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
            </div>
            <div>
              <label for="doc-slug" class="block text-xs font-medium text-ink-secondary">Slug</label>
              <input id="doc-slug" type="text" bind:value={slug} readonly={mode === 'edit'} required class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary read-only:opacity-70" />
            </div>
            <div>
              <label for="doc-category" class="block text-xs font-medium text-ink-secondary">Category</label>
              <select id="doc-category" bind:value={category} class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary">
                {#each DOCUMENT_CATEGORIES as cat (cat.slug)}
                  <option value={cat.slug}>{cat.title}</option>
                {/each}
              </select>
            </div>
            <div>
              <label for="doc-aliases" class="block text-xs font-medium text-ink-secondary">Aliases (comma-separated)</label>
              <input id="doc-aliases" type="text" bind:value={aliasesText} class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
            </div>
          </div>
          <div>
            <label for="doc-desc" class="block text-xs font-medium text-ink-secondary">Short Description</label>
            <textarea id="doc-desc" rows="2" bind:value={shortDescription} required class="mt-1 w-full rounded-lg border border-border-strong bg-canvas-paper p-3 text-sm text-ink-primary"></textarea>
          </div>
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label for="doc-fee" class="block text-xs font-medium text-ink-secondary">Processing Fee</label>
              <input id="doc-fee" type="text" bind:value={fee} placeholder="₱50 per page" class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
            </div>
            <div>
              <label for="doc-time" class="block text-xs font-medium text-ink-secondary">Processing Time</label>
              <input id="doc-time" type="text" bind:value={processingTime} placeholder="6–13 days" class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
            </div>
            <div>
              <label for="doc-sum-office" class="block text-xs font-medium text-ink-secondary">Summary Issuing Office</label>
              <input id="doc-sum-office" type="text" bind:value={summaryOffice} class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
            </div>
          </div>
        </section>

        <section class="rounded-xl border border-border-subtle bg-surface-card p-5 space-y-4">
          <h2 class="font-heading text-base font-bold text-ink-primary">Issuing Office Details</h2>
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label for="off-name" class="block text-xs font-medium text-ink-secondary">Office Name</label>
              <input id="off-name" type="text" bind:value={officeName} class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
            </div>
            <div>
              <label for="off-campus" class="block text-xs font-medium text-ink-secondary">Campus</label>
              <input id="off-campus" type="text" bind:value={officeCampus} class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
            </div>
            <div>
              <label for="off-loc" class="block text-xs font-medium text-ink-secondary">Location</label>
              <input id="off-loc" type="text" bind:value={officeLocation} class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
            </div>
            <div>
              <label for="off-hours" class="block text-xs font-medium text-ink-secondary">Hours</label>
              <input id="off-hours" type="text" bind:value={officeHours} class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
            </div>
            <div>
              <label for="off-contact" class="block text-xs font-medium text-ink-secondary">Contact</label>
              <input id="off-contact" type="text" bind:value={officeContact} class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
            </div>
            <div>
              <label for="off-map" class="block text-xs font-medium text-ink-secondary">Campus Map Link</label>
              <input id="off-map" type="text" bind:value={officeMapHref} placeholder="/map?q=..." class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
            </div>
          </div>
        </section>

        <section class="rounded-xl border border-border-subtle bg-surface-card p-5 space-y-4">
          <div class="flex items-center justify-between">
            <h2 class="font-heading text-base font-bold text-ink-primary">Requirements</h2>
            <button
              type="button"
              onclick={() => (requirements = [...requirements, { group: '', note: '', items: [{ label: '' }] }])}
              class="cursor-pointer rounded-lg border border-border-subtle px-2.5 py-1 text-xs font-medium text-brand-crimson hover:border-brand-crimson"
            >
              + Add group
            </button>
          </div>
          {#each requirements as group, gIdx (gIdx)}
            <div class="rounded-lg border border-border-subtle bg-canvas-paper p-3.5 space-y-3">
              <div class="flex items-center gap-2">
                <input type="text" bind:value={group.group} placeholder="Group title (e.g. Base requirements)" class="h-9 flex-1 rounded border border-border-strong bg-surface-card px-2.5 text-sm text-ink-primary" />
                <button type="button" onclick={() => (requirements = requirements.filter((_, i) => i !== gIdx))} class="cursor-pointer text-xs text-brand-crimson hover:underline">Remove</button>
              </div>
              <div class="space-y-2">
                {#each group.items as item, iIdx (iIdx)}
                  <div class="flex flex-wrap items-center gap-2">
                    <input type="text" bind:value={item.label} placeholder="Requirement item" class="h-9 min-w-[180px] flex-1 rounded border border-border-strong bg-surface-card px-2.5 text-xs text-ink-primary" />
                    <input type="text" bind:value={item.quantity} placeholder="Qty (optional)" class="h-9 w-28 rounded border border-border-strong bg-surface-card px-2.5 text-xs text-ink-primary" />
                    <input type="text" bind:value={item.note} placeholder="Note (optional)" class="h-9 w-36 rounded border border-border-strong bg-surface-card px-2.5 text-xs text-ink-primary" />
                    <button type="button" onclick={() => (group.items = group.items.filter((_, idx) => idx !== iIdx))} class="cursor-pointer text-xs text-ink-muted hover:text-brand-crimson">×</button>
                  </div>
                {/each}
                <button
                  type="button"
                  onclick={() => (group.items = [...group.items, { label: '' }])}
                  class="cursor-pointer text-xs font-medium text-brand-crimson hover:underline"
                >
                  + Add item
                </button>
              </div>
            </div>
          {/each}
        </section>

        <section class="rounded-xl border border-border-subtle bg-surface-card p-5 space-y-4">
          <div class="flex items-center justify-between">
            <h2 class="font-heading text-base font-bold text-ink-primary">Request Procedure</h2>
            <button
              type="button"
              onclick={() => (steps = [...steps, { title: '', instructions: '' }])}
              class="cursor-pointer rounded-lg border border-border-subtle px-2.5 py-1 text-xs font-medium text-brand-crimson hover:border-brand-crimson"
            >
              + Add step
            </button>
          </div>
          {#each steps as step, sIdx (sIdx)}
            <div class="rounded-lg border border-border-subtle bg-canvas-paper p-3.5 space-y-2.5">
              <div class="flex items-center gap-2">
                <span class="text-xs font-bold text-ink-muted">Step {sIdx + 1}</span>
                <input type="text" bind:value={step.title} placeholder="Step title" class="h-9 flex-1 rounded border border-border-strong bg-surface-card px-2.5 text-sm text-ink-primary" />
                <button type="button" onclick={() => (steps = steps.filter((_, i) => i !== sIdx))} class="cursor-pointer text-xs text-brand-crimson hover:underline">Remove</button>
              </div>
              <textarea rows="2" bind:value={step.instructions} placeholder="Instructions" class="w-full rounded border border-border-strong bg-surface-card p-2.5 text-xs text-ink-primary"></textarea>
              <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input type="text" bind:value={step.office} placeholder="Office / location (optional)" class="h-8 rounded border border-border-strong bg-surface-card px-2.5 text-xs text-ink-primary" />
                <input type="text" bind:value={step.officeMapHref} placeholder="Map link e.g. /map?q=... (optional)" class="h-8 rounded border border-border-strong bg-surface-card px-2.5 text-xs text-ink-primary" />
              </div>
              {#each step.links ?? [] as item, lIdx (lIdx)}
                <div class="flex flex-wrap gap-2">
                  <input aria-label="Step link label" bind:value={item.label} class="min-w-0 flex-1 rounded border border-border-strong bg-surface-card px-2 py-1 text-xs" />
                  <input aria-label="Step link destination" bind:value={item.href} class="min-w-0 flex-1 rounded border border-border-strong bg-surface-card px-2 py-1 text-xs" />
                  <button type="button" class="text-xs text-brand-crimson" onclick={() => { step.links = step.links?.filter((_, index) => index !== lIdx); }}>Remove link</button>
                </div>
              {/each}
              <button type="button" class="text-xs font-medium text-brand-crimson" onclick={() => { step.links = [...(step.links ?? []), { label: '', href: '' }]; }}>Add step link</button>
            </div>
          {/each}
        </section>

        <section class="space-y-3 rounded-xl border border-border-subtle bg-surface-card p-5">
          <div class="flex items-center justify-between gap-2">
            <h2 class="font-heading text-base font-bold text-ink-primary">Resource Links</h2>
            <button type="button" class="text-xs font-medium text-brand-crimson" onclick={() => { resources = [...resources, { label: '', href: '' }]; }}>Add resource link</button>
          </div>
          {#each resources as item, index (index)}
            <div class="flex flex-wrap gap-2">
              <input aria-label="Resource link label" placeholder="Label" bind:value={item.label} class="min-w-0 flex-1 rounded border border-border-strong bg-canvas-paper px-2 py-1 text-sm" />
              <input aria-label="Resource link destination" placeholder="Link" bind:value={item.href} class="min-w-0 flex-1 rounded border border-border-strong bg-canvas-paper px-2 py-1 text-sm" />
              <button type="button" class="text-xs text-brand-crimson" onclick={() => { resources = resources.filter((_, itemIndex) => itemIndex !== index); }}>Remove link</button>
            </div>
          {/each}
        </section>

        <section class="rounded-xl border border-border-subtle bg-surface-card p-5 space-y-4">
          <div class="flex items-center justify-between">
            <h2 class="font-heading text-base font-bold text-ink-primary">FAQs</h2>
            <button
              type="button"
              onclick={() => (faqs = [...faqs, { question: '', answer: '' }])}
              class="cursor-pointer rounded-lg border border-border-subtle px-2.5 py-1 text-xs font-medium text-brand-crimson hover:border-brand-crimson"
            >
              + Add FAQ
            </button>
          </div>
          {#each faqs as faq, fIdx (fIdx)}
            <div class="rounded-lg border border-border-subtle bg-canvas-paper p-3.5 space-y-2">
              <div class="flex items-center gap-2">
                <input type="text" bind:value={faq.question} placeholder="Question" class="h-9 flex-1 rounded border border-border-strong bg-surface-card px-2.5 text-sm text-ink-primary" />
                <button type="button" onclick={() => (faqs = faqs.filter((_, i) => i !== fIdx))} class="cursor-pointer text-xs text-brand-crimson hover:underline">Remove</button>
              </div>
              <textarea rows="2" bind:value={faq.answer} placeholder="Answer (Markdown supported)" class="w-full rounded border border-border-strong bg-surface-card p-2.5 text-xs text-ink-primary"></textarea>
            </div>
          {/each}
        </section>
      </div>

      <aside class="space-y-6">
        <section class="rounded-xl border border-border-subtle bg-surface-card p-5 space-y-4">
          <h2 class="font-heading text-base font-bold text-ink-primary">Freshness & Verification</h2>
          <div class="flex items-center justify-between">
            <span class="text-xs text-ink-secondary">Freshness score</span>
            <span class="inline-flex rounded bg-surface-subtle px-2 py-0.5 text-xs font-semibold text-ink-primary">
              {freshness.score}%
            </span>
          </div>
          <div>
            <label for="doc-updated" class="block text-xs font-medium text-ink-secondary">Last Updated (YYYY-MM-DD)</label>
            <input id="doc-updated" type="date" bind:value={updatedDate} class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
          </div>
          {#if mode === 'edit'}
            <button
              type="submit"
              formaction="?/verifyToday"
              class="w-full cursor-pointer rounded-lg border border-brand-crimson bg-brand-crimson-wash px-3 py-2 text-xs font-semibold text-brand-crimson hover:bg-brand-crimson-solid hover:text-white transition-colors"
            >
              Confirm updated today
            </button>
          {/if}
          {#if verifierName}
            <label class="flex cursor-pointer items-start gap-2.5 pt-1 text-xs text-ink-secondary">
              <input type="checkbox" bind:checked={verifiedToggle} class="mt-0.5 h-4 w-4 accent-brand-crimson" />
              <span>Show <strong class="text-ink-primary">Verified by {verifierName}</strong> on document</span>
            </label>
          {:else}
            <p class="text-xs text-ink-muted">
              Add your name in <a href="/admin/account" class="font-medium text-brand-crimson underline">Account settings</a> to verify documents.
            </p>
          {/if}
        </section>

        <section class="rounded-xl border border-border-subtle bg-surface-card p-5 space-y-3">
          <div class="flex items-center justify-between">
            <h2 class="font-heading text-base font-bold text-ink-primary">Sources</h2>
            <button
              type="button"
              onclick={() => (sources = [...sources, { label: '', url: '' }])}
              class="cursor-pointer text-xs font-medium text-brand-crimson hover:underline"
            >
              + Add source
            </button>
          </div>
          {#each sources as source, idx (idx)}
            <div class="space-y-1.5 rounded-lg border border-border-subtle bg-canvas-paper p-2.5">
              <input type="text" bind:value={source.label} placeholder="Source label" class="h-8 w-full rounded border border-border-strong bg-surface-card px-2 text-xs text-ink-primary" />
              <div class="flex items-center gap-2">
                <input type="url" bind:value={source.url} placeholder="https://..." class="h-8 flex-1 rounded border border-border-strong bg-surface-card px-2 text-xs text-ink-primary" />
                {#if sources.length > 1}
                  <button type="button" onclick={() => (sources = sources.filter((_, i) => i !== idx))} class="cursor-pointer text-xs text-brand-crimson">×</button>
                {/if}
              </div>
            </div>
          {/each}
        </section>

        <section class="rounded-xl border border-border-subtle bg-surface-card p-5 space-y-2">
          <label for="doc-notes" class="block font-heading text-base font-bold text-ink-primary">Additional Notes (Markdown)</label>
          <textarea id="doc-notes" rows="4" bind:value={additionalNotesMarkdown} class="w-full rounded-lg border border-border-strong bg-canvas-paper p-3 text-xs text-ink-primary"></textarea>
        </section>
      </aside>
    </div>
  </div>
</form>
