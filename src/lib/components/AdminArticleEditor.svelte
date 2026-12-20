<script lang="ts">
  import AdminRelationshipLink from '#lib/components/AdminRelationshipLink.svelte';
  import { beforeNavigate, goto } from '$app/navigation';
  import { Collapsible, Dialog } from 'bits-ui';
  import { getArticleFreshness, normalizeFreshnessMode, type FreshnessMode } from '#lib/freshness';
  import MilkdownEditor from '#lib/components/MilkdownEditor.svelte';

  interface SourceEntry {
    label: string;
    url?: string;
  }

  interface Props {
    mode: 'create' | 'edit';
    initial?: {
      slug?: string;
      title: string;
      category: string;
      source?: string;
      sourceUrl?: string;
      sources?: SourceEntry[];
      updatedDate?: string;
      freshnessMode?: FreshnessMode;
      verifiedBy?: string | null;
      body: string;
    };
    categories?: string[];
    verifierName?: string | null;
    errorMessage?: string | null;
    saved?: boolean;
  }

  const { mode, initial, categories = [], verifierName = null, errorMessage = null, saved = false }: Props = $props();

  const KNOWN_CATEGORIES = [
    'enrollment',
    'academics',
    'documents',
    'scholarships',
    'policies',
    'organizations',
    'campus-life',
  ];

  let title = $state('');
  let category = $state('');
  let categoryOpen = $state(false);
  let filterCategories = $state(false);
  let highlightedIndex = $state(-1);
  let sources = $state<Array<{ label: string; url: string }>>([]);
  let freshnessMode = $state<FreshnessMode>('auto');
  let verificationAction = $state<'unchanged' | 'verify' | 'remove'>('unchanged');
  const yourVerificationShown = $derived(verificationAction === 'verify' || (verificationAction === 'unchanged' && Boolean(verifierName && initial?.verifiedBy === verifierName)));
  const otherVerifier = $derived(verificationAction === 'unchanged' && initial?.verifiedBy && initial.verifiedBy !== verifierName ? initial.verifiedBy : null);
  let body = $state('');

  const availableCategories = $derived(
    Array.from(new Set([...KNOWN_CATEGORIES, ...categories])).sort((a, b) => a.localeCompare(b)),
  );

  const filteredCategories = $derived.by(() => {
    const query = filterCategories ? category.trim().toLowerCase() : '';
    return query
      ? availableCategories.filter((cat) => cat.toLowerCase().includes(query))
      : availableCategories;
  });

  function selectCategory(cat: string) {
    category = cat;
    categoryOpen = false;
    filterCategories = false;
    highlightedIndex = -1;
  }

  function handleCategoryKeydown(event: KeyboardEvent) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!categoryOpen) {
        categoryOpen = true;
        highlightedIndex = filteredCategories.length > 0 ? 0 : -1;
      } else if (filteredCategories.length > 0) {
        highlightedIndex = (highlightedIndex + 1) % filteredCategories.length;
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (!categoryOpen) {
        categoryOpen = true;
        highlightedIndex = filteredCategories.length - 1;
      } else if (filteredCategories.length > 0) {
        highlightedIndex =
          highlightedIndex <= 0 ? filteredCategories.length - 1 : highlightedIndex - 1;
      }
    } else if (event.key === 'Enter' && categoryOpen && highlightedIndex >= 0) {
      const chosen = filteredCategories[highlightedIndex];
      if (chosen) {
        event.preventDefault();
        selectCategory(chosen);
      }
    } else if (event.key === 'Escape' && categoryOpen) {
      event.preventDefault();
      categoryOpen = false;
      highlightedIndex = -1;
    }
  }

  let openDetails = $state(true);
  let openFreshness = $state(true);
  let openVerification = $state(true);
  let openSources = $state(true);

  $effect(() => {
    title = initial?.title ?? '';
    category = initial?.category ?? '';
    freshnessMode = normalizeFreshnessMode(initial?.freshnessMode);
    verificationAction = 'unchanged';
    const seededSources: Array<{ label: string; url: string }> = (initial?.sources ?? []).map((s) => ({
      label: s.label,
      url: s.url ?? '',
    }));
    if (seededSources.length === 0 && initial?.source) {
      seededSources.push({ label: initial.source, url: initial.sourceUrl ?? '' });
    }
    sources = seededSources.length > 0 ? seededSources : [{ label: '', url: '' }];
    body = initial?.body ?? '';
  });

  function addSource() {
    sources = [...sources, { label: '', url: '' }];
  }

  function removeSource(index: number) {
    sources = sources.filter((_, i) => i !== index);
  }

  function normalizeSources(list: ReadonlyArray<{ label: string; url?: string }>): string {
    return JSON.stringify(
      list
        .map((s) => ({
          label: s.label.trim(),
          ...(s.url?.trim() ? { url: s.url.trim() } : {}),
        }))
        .filter((s) => s.label.length > 0),
    );
  }

  const initialSourcesList = $derived.by(() => {
    const list = (initial?.sources ?? []).map((s) => ({ label: s.label, url: s.url ?? '' }));
    if (list.length === 0 && initial?.source) {
      list.push({ label: initial.source, url: initial.sourceUrl ?? '' });
    }
    return list;
  });

  const initialSerializedSources = $derived(normalizeSources(initialSourcesList));
  const serializedSources = $derived(normalizeSources(sources));

  const liveFreshness = $derived(
    getArticleFreshness({
      updatedDate: initial?.updatedDate ?? new Date().toISOString().slice(0, 10),
      category,
      body,
      freshnessMode,
    }),
  );

  const isDirty = $derived(
    title !== (initial?.title ?? '') ||
      category !== (initial?.category ?? '') ||
      freshnessMode !== normalizeFreshnessMode(initial?.freshnessMode) ||
      verificationAction !== 'unchanged' ||
      serializedSources !== initialSerializedSources ||
      body.trimEnd() !== (initial?.body ?? '').trimEnd(),
  );

  let isSubmitting = $state(false);
  let leaveDialogOpen = $state(false);
  let pendingUrl = $state<string | null>(null);
  let allowLeave = $state(false);

  beforeNavigate(({ cancel, to, type }) => {
    if (allowLeave || isSubmitting || !isDirty) return;
    if (type === 'leave') {
      cancel();
      return;
    }
    cancel();
    pendingUrl = to ? `${to.url.pathname}${to.url.search}${to.url.hash}` : '/admin/articles';
    leaveDialogOpen = true;
  });

  async function confirmLeave() {
    allowLeave = true;
    leaveDialogOpen = false;
    await goto(pendingUrl ?? '/admin/articles');
  }
</script>

<form
  method="POST"
  action={mode === 'create' ? undefined : '?/save'}
  onsubmit={() => {
    isSubmitting = true;
  }}
  class="flex min-h-0 flex-1 flex-col gap-4"
>
  <input type="hidden" name="verificationAction" value={verificationAction} />
  <div class="flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface-card px-4 py-3">
    <div class="flex min-w-0 items-center gap-3">
      <a
        href="/admin/articles"
        class="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-medium text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary"
      >
        ← Student Guides
      </a>
      <span aria-hidden="true" class="text-border-strong">/</span>
      <h1 class="truncate font-heading text-base font-bold text-ink-primary sm:text-lg">
        {title.trim() || (mode === 'create' ? 'New Student Guide' : 'Edit Student Guide')}
      </h1>
    </div>

    <div class="flex flex-wrap items-center gap-2.5">
      {#if mode === 'edit' && initial?.slug}<AdminRelationshipLink domain="guide" id={initial.slug} />{/if}
      <span
        role="status"
        class={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
          isDirty
            ? 'border-brand-crimson/30 bg-brand-crimson-wash text-brand-crimson'
            : 'border-border-subtle bg-canvas-paper text-ink-secondary'
        }`}
      >
        <span
          aria-hidden="true"
          class={`h-1.5 w-1.5 rounded-full ${
            isSubmitting
              ? 'bg-brand-gold animate-pulse'
              : isDirty
                ? 'bg-brand-crimson'
                : saved || mode === 'edit'
                  ? 'bg-emerald-600 dark:bg-emerald-400'
                  : 'bg-ink-muted'
          }`}
        ></span>
        {isSubmitting
          ? 'Saving…'
          : isDirty
            ? 'Unsaved changes'
            : saved || mode === 'edit'
              ? 'Saved'
              : 'Draft'}
      </span>
      <button
        type="submit"
        class="cursor-pointer rounded-lg bg-brand-crimson-solid px-4 py-2 text-sm font-semibold text-white hover:opacity-95"
      >
        {mode === 'create' ? 'Create guide' : 'Save changes'}
      </button>
    </div>
  </div>

  {#if errorMessage}
    <div role="alert" class="shrink-0 rounded-lg border border-brand-crimson/30 bg-brand-crimson-wash px-4 py-3 text-sm text-brand-crimson">
      {errorMessage}
    </div>
  {/if}

  <input type="hidden" name="body" value={body} />

  <div class="grid min-h-0 flex-1 grid-cols-1 gap-6 lg:grid-cols-[440px_minmax(0,1fr)] xl:grid-cols-[480px_minmax(0,1fr)]">
    <div class="space-y-4 lg:h-full lg:min-h-0 lg:overflow-y-auto lg:pr-2 [scrollbar-width:thin]">
      <Collapsible.Root
        bind:open={openDetails}
        class="rounded-xl border border-border-subtle bg-surface-card p-4 sm:p-5"
      >
        <Collapsible.Trigger class="group flex w-full cursor-pointer items-center justify-between gap-2 text-left">
          <span class="text-xs font-semibold uppercase tracking-wider text-ink-muted">Details</span>
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" class="h-4 w-4 text-ink-muted transition-transform group-data-[state=open]:rotate-180">
            <path d="m5 7.5 5 5 5-5" />
          </svg>
        </Collapsible.Trigger>

        <Collapsible.Content forceMount class={openDetails ? 'mt-3 grid grid-cols-1 gap-3.5' : 'hidden'}>
          <label class="block text-sm">
            <span class="font-medium text-ink-primary">Title</span>
            <input
              name="title"
              bind:value={title}
              required
              class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary"
            />
          </label>

          <div class="block text-sm">
            <label for="article-category-input" class="font-medium text-ink-primary">Category</label>
            <div class="relative mt-1">
              <input
                id="article-category-input"
                name="category"
                type="text"
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={categoryOpen && filteredCategories.length > 0}
                aria-controls="article-category-listbox"
                autocomplete="off"
                bind:value={category}
                required
                placeholder="Type or select a category..."
                onfocus={() => {
                  categoryOpen = true;
                  filterCategories = false;
                  highlightedIndex = -1;
                }}
                oninput={() => {
                  categoryOpen = true;
                  filterCategories = true;
                  highlightedIndex = -1;
                }}
                onblur={() => {
                  categoryOpen = false;
                  highlightedIndex = -1;
                }}
                onkeydown={handleCategoryKeydown}
                class="h-10 w-full rounded-lg border border-border-strong bg-canvas-paper pl-3 pr-9 text-sm text-ink-primary"
              />
              <button
                type="button"
                tabindex={-1}
                aria-label="Toggle category options"
                onmousedown={(e) => {
                  e.preventDefault();
                  categoryOpen = !categoryOpen;
                  filterCategories = false;
                  highlightedIndex = -1;
                }}
                class="absolute inset-y-0 right-0 flex w-9 cursor-pointer items-center justify-center text-ink-muted hover:text-ink-primary"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  class={`h-4 w-4 transition-transform ${categoryOpen ? 'rotate-180' : ''}`}
                >
                  <path d="m5 7.5 5 5 5-5" />
                </svg>
              </button>

              {#if categoryOpen && filteredCategories.length > 0}
                <ul
                  id="article-category-listbox"
                  role="listbox"
                  class="absolute left-0 right-0 top-full z-20 mt-1 max-h-56 overflow-y-auto rounded-lg border border-border-strong bg-canvas-paper py-1 shadow-lg [scrollbar-width:thin]"
                >
                  {#each filteredCategories as cat, index (cat)}
                    <li role="presentation">
                      <button
                        type="button"
                        role="option"
                        aria-selected={category === cat}
                        onmousedown={(e) => {
                          e.preventDefault();
                          selectCategory(cat);
                        }}
                        onmouseenter={() => (highlightedIndex = index)}
                        class={`flex w-full cursor-pointer items-center justify-between px-3 py-1.5 text-left text-sm transition-colors ${
                          index === highlightedIndex
                            ? 'bg-surface-subtle text-ink-primary'
                            : category === cat
                              ? 'bg-brand-crimson-wash font-medium text-brand-crimson'
                              : 'text-ink-primary hover:bg-surface-subtle'
                        }`}
                      >
                        <span>{cat}</span>
                        {#if category === cat}
                          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" class="h-3.5 w-3.5 text-brand-crimson">
                            <path d="m4.5 10.5 3.5 3.5 7.5-8" />
                          </svg>
                        {/if}
                      </button>
                    </li>
                  {/each}
                </ul>
              {/if}
            </div>
          </div>
        </Collapsible.Content>
      </Collapsible.Root>

      <Collapsible.Root
        bind:open={openSources}
        class="rounded-xl border border-border-subtle bg-surface-card p-4 sm:p-5"
      >
        <Collapsible.Trigger class="group flex w-full cursor-pointer items-center justify-between gap-2 text-left">
          <span class="text-xs font-semibold uppercase tracking-wider text-ink-muted">Sources</span>
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" class="h-4 w-4 text-ink-muted transition-transform group-data-[state=open]:rotate-180">
            <path d="m5 7.5 5 5 5-5" />
          </svg>
        </Collapsible.Trigger>

        <input type="hidden" name="sourcesJson" value={serializedSources} />

        <Collapsible.Content forceMount class={openSources ? 'mt-3 space-y-3' : 'hidden'}>
          {#if sources.length === 0}
            <p class="text-xs text-ink-muted">No sources added.</p>
          {:else}
            <div class="space-y-3">
              {#each sources as entry, index (index)}
                <div class="space-y-1.5 rounded-lg border border-border-subtle bg-canvas-paper p-2.5">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-[11px] font-medium uppercase tracking-wide text-ink-muted">
                      Source {index + 1}
                    </span>
                    <button
                      type="button"
                      onclick={() => removeSource(index)}
                      aria-label={`Remove source ${index + 1}`}
                      class="cursor-pointer text-xs font-medium text-brand-crimson hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                  <input
                    type="text"
                    bind:value={entry.label}
                    placeholder="Label"
                    aria-label={`Source ${index + 1} label`}
                    class="h-9 w-full rounded-lg border border-border-strong bg-surface-card px-2.5 text-sm text-ink-primary"
                  />
                  <input
                    type="url"
                    bind:value={entry.url}
                    placeholder="https://... (optional)"
                    aria-label={`Source ${index + 1} URL`}
                    class="h-9 w-full rounded-lg border border-border-strong bg-surface-card px-2.5 text-sm text-ink-primary"
                  />
                </div>
              {/each}
            </div>
          {/if}

          <button
            type="button"
            onclick={addSource}
            class="cursor-pointer rounded-lg border border-border-subtle bg-canvas-paper px-3 py-1.5 text-xs font-medium text-ink-primary hover:border-brand-crimson hover:text-brand-crimson"
          >
            + Add source
          </button>
        </Collapsible.Content>
      </Collapsible.Root>

      <Collapsible.Root
        bind:open={openFreshness}
        class="rounded-xl border border-border-subtle bg-surface-card p-4"
      >
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-semibold uppercase tracking-wider text-ink-muted">Freshness</span>
          <Collapsible.Trigger
            aria-label={openFreshness ? 'Collapse Freshness' : 'Expand Freshness'}
            class="cursor-pointer rounded p-1 text-ink-muted hover:bg-surface-subtle hover:text-ink-primary"
          >
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" class={`h-3.5 w-3.5 transition-transform ${openFreshness ? 'rotate-180' : ''}`}>
              <path d="m5 7.5 5 5 5-5" />
            </svg>
          </Collapsible.Trigger>
        </div>
        <Collapsible.Content forceMount class={openFreshness ? 'mt-3 space-y-3' : 'hidden'}>
          <div class="flex items-center justify-between gap-2 rounded-lg border border-border-subtle bg-canvas-paper px-3 py-2 text-xs">
            <span class="font-medium text-ink-secondary">Status</span>
            {#if liveFreshness.status === 'current'}
              <span class="inline-flex rounded bg-emerald-500/15 px-2 py-0.5 font-medium text-emerald-700 dark:text-emerald-300">
                {liveFreshness.score}%
              </span>
            {:else if liveFreshness.status === 'aging'}
              <span class="inline-flex rounded bg-amber-500/15 px-2 py-0.5 font-medium text-amber-700 dark:text-amber-300">
                {liveFreshness.score}%
              </span>
            {:else}
              <span class="inline-flex rounded bg-brand-crimson-wash px-2 py-0.5 font-medium text-brand-crimson">
                {liveFreshness.score}%
              </span>
            {/if}
          </div>
          <label class="block text-sm">
            <span class="font-medium text-ink-primary">Article Type</span>
            <select
              name="freshnessMode"
              bind:value={freshnessMode}
              class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary"
            >
              <option value="auto">Auto (category &amp; claims)</option>
              <option value="time-sensitive">Time-sensitive (90d / 180d)</option>
              <option value="evergreen">Evergreen (180d / 365d)</option>
            </select>
          </label>
          {#if mode === 'edit'}
            <button
              type="submit"
              formaction="?/verify"
              disabled={isDirty}
              title={isDirty ? 'Save changes before confirming the article is current' : undefined}
              class="w-full cursor-pointer rounded-lg border border-border-subtle bg-canvas-paper px-3 py-2 text-xs font-medium text-emerald-700 hover:border-emerald-500/40 hover:bg-emerald-500/10 disabled:cursor-not-allowed disabled:opacity-50 dark:text-emerald-300"
            >
              Confirm updated
            </button>
          {/if}
        </Collapsible.Content>
      </Collapsible.Root>

      <Collapsible.Root bind:open={openVerification} class="rounded-xl border border-border-subtle bg-surface-card p-4">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-semibold uppercase tracking-wider text-ink-muted">Verification</span>
          <Collapsible.Trigger aria-label={openVerification ? 'Collapse Verification' : 'Expand Verification'} class="cursor-pointer rounded p-1 text-ink-muted hover:bg-surface-subtle hover:text-ink-primary">
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" class={`h-3.5 w-3.5 transition-transform ${openVerification ? 'rotate-180' : ''}`}><path d="m5 7.5 5 5 5-5" /></svg>
          </Collapsible.Trigger>
        </div>
        <Collapsible.Content forceMount class={openVerification ? 'mt-3 space-y-3' : 'hidden'}>
          <label class="flex items-center gap-2 text-sm font-medium text-ink-primary">
            <input type="checkbox" checked={yourVerificationShown} disabled={!verifierName} onchange={(event) => {
              verificationAction = event.currentTarget.checked ? (initial?.verifiedBy === verifierName ? 'unchanged' : 'verify') : (initial?.verifiedBy === verifierName ? 'remove' : 'unchanged');
            }} class="h-4 w-4 accent-brand-crimson" />
            Show your verification on the article
          </label>
          <span class="inline-flex max-w-full items-center gap-1 rounded-full bg-brand-crimson-wash px-2 py-0.5 text-[11px] font-medium text-brand-crimson [overflow-wrap:anywhere]"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="h-3 w-3 shrink-0"><path d="m5 12 4 4L19 6" /></svg>Verified by {verifierName ?? 'Your name'}</span>
          {#if otherVerifier}
            <p class="text-xs text-ink-secondary">Currently verified by {otherVerifier}.</p>
          {/if}
          {#if !verifierName}
            <p class="text-xs text-ink-secondary">Add your name in <a href="/admin/account" class="font-medium text-brand-crimson underline">Account settings</a> to verify an article.</p>
          {/if}
        </Collapsible.Content>
      </Collapsible.Root>
    </div>

    <div class="flex min-h-0 flex-col lg:h-full">
      <MilkdownEditor value={initial?.body ?? ''} onChange={(next) => { body = next; }} />
    </div>
  </div>
</form>

<Dialog.Root bind:open={leaveDialogOpen}>
  <Dialog.Portal>
    <Dialog.Overlay class="fixed inset-0 z-50 bg-black/50" />
    <Dialog.Content class="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border-subtle bg-surface-card p-6 text-ink-primary shadow-2xl">
      <Dialog.Title class="font-heading text-lg font-bold text-ink-primary">
        Unsaved changes
      </Dialog.Title>
      <Dialog.Description class="mt-2 text-sm text-ink-secondary">
        You have unsaved changes to this article. Discard changes and leave?
      </Dialog.Description>
      <div class="mt-6 flex justify-end gap-2">
        <Dialog.Close
          onclick={() => {
            pendingUrl = null;
          }}
          class="cursor-pointer rounded-lg border border-border-strong px-4 py-2 text-sm font-semibold text-ink-primary hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-brand-crimson"
        >
          Stay
        </Dialog.Close>
        <button
          type="button"
          onclick={confirmLeave}
          class="cursor-pointer rounded-lg bg-brand-crimson-solid px-4 py-2 text-sm font-semibold text-white hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-crimson"
        >
          Discard
        </button>
      </div>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>
