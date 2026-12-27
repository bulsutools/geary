<script lang="ts">
  import type { GearyResource } from '#lib/geary-resources';
  import { enhance } from '$app/forms';
  import { beforeNavigate, goto } from '$app/navigation';
  import { Button, Dialog } from 'bits-ui';
  import { getContext, onMount, type Snippet } from 'svelte';
  import { formatCategoryTitle, normalizeCategory } from '../../data/categories';
  import { workspaceHeaderActions, type RegisterWorkspaceActions } from '#lib/components/admin/workspace-header';

  interface SourceEntry {
    label: string;
    url?: string;
  }

  interface Props {
    mode: 'create' | 'edit';
    cardResources?: GearyResource[];
    initial?: {
      slug?: string;
      title: string;
      category: string;
      source?: string;
      sourceUrl?: string;
      sources?: SourceEntry[];
      updatedDate?: string;
      body: string;
    };
    categories?: Array<string | { slug: string; title: string }>;
    errorMessage?: string | null;
    saved?: boolean;
    headerAction?: Snippet;
  }

  const { mode, initial, cardResources = [], categories = [], errorMessage = null, saved = false, headerAction }: Props = $props();

  const KNOWN_CATEGORIES = [
    'Enrollment',
    'Academics',
    'Documents',
    'Scholarships',
    'Policies',
    'Organizations',
    'Campus Life',
  ];

  let title = $state('');
  let category = $state('');
  let categoryOpen = $state(false);
  let filterCategories = $state(false);
  let highlightedIndex = $state(-1);
  let sources = $state<Array<{ label: string; url: string }>>([]);
  let body = $state('');
  let initialEditorBody = $state('');


  const categoryTitleBySlug = $derived.by(() => {
    const map = new Map<string, string>();
    for (const item of categories) {
      if (typeof item === 'string') {
        const slug = normalizeCategory(item);
        if (slug) map.set(slug, formatCategoryTitle(slug));
      } else {
        const slug = normalizeCategory(item.slug);
        if (slug) map.set(slug, item.title.trim() || formatCategoryTitle(slug));
      }
    }
    return map;
  });

  function toFriendlyCategory(raw: string): string {
    const trimmed = raw.trim();
    if (!trimmed) return '';
    const slug = normalizeCategory(trimmed);
    return categoryTitleBySlug.get(slug) ?? formatCategoryTitle(slug) ?? trimmed;
  }

  const availableCategories = $derived.by(() => {
    const labels = new Set<string>();
    if (categories.length > 0) {
      for (const title of categoryTitleBySlug.values()) labels.add(title);
    } else {
      for (const label of KNOWN_CATEGORIES) labels.add(label);
    }
    return Array.from(labels).sort((a, b) => a.localeCompare(b));
  });

  const normalizedCategorySlug = $derived(normalizeCategory(category));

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

  type EditorSection = 'Details';
  const formId = $props.id();
  let openSection = $state<EditorSection>();
  let validationMessage = $state('');

  $effect(() => {
    title = initial?.title ?? '';
    category = initial?.category ? toFriendlyCategory(initial.category) : '';
    const seededSources: Array<{ label: string; url: string }> = (initial?.sources ?? []).map((s) => ({
      label: s.label,
      url: s.url ?? '',
    }));
    if (seededSources.length === 0 && initial?.source) {
      seededSources.push({ label: initial.source, url: initial.sourceUrl ?? '' });
    }
    sources = seededSources.length > 0 ? seededSources : [{ label: '', url: '' }];
    const markdown = initial?.body ?? '';
    body = markdown;
    initialEditorBody = markdown;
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

  const isDirty = $derived(
    title !== (initial?.title ?? '') ||
      normalizedCategorySlug !== normalizeCategory(initial?.category ?? '') ||
      serializedSources !== initialSerializedSources ||
      body.trimEnd() !== initialEditorBody.trimEnd(),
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

  onMount(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (allowLeave || isSubmitting || !isDirty) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  });

  async function confirmLeave() {
    allowLeave = true;
    leaveDialogOpen = false;
    await goto(pendingUrl ?? '/admin/articles');
  }

  const registerHeader = getContext<RegisterWorkspaceActions>(workspaceHeaderActions);
  $effect(() => {
    const headerTitle = title.trim() || (mode === 'create' ? 'New Student Guide' : 'Edit Student Guide');
    return registerHeader(articleHeaderActions, undefined, { title: headerTitle, backHref: '/admin/articles' });
  });
</script>

{#snippet articleHeaderActions()}
  <div class="flex flex-wrap items-center gap-2">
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
    {#if headerAction}{@render headerAction()}{/if}
    {@render sectionDialog('Details', 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01', editDetails)}
    <Button.Root
      type="submit"
      form={formId}
      class="cursor-pointer rounded-lg bg-brand-crimson-solid px-4 py-2 text-sm font-semibold text-white hover:opacity-95"
    >
      {mode === 'create' ? 'Create guide' : 'Save changes'}
    </Button.Root>
  </div>
{/snippet}

<form
  id={formId}
  method="POST"
  action={mode === 'create' ? undefined : '?/save'}
  use:enhance={({ cancel }) => {
    if (!title.trim() || !category.trim()) {
      cancel();
      validationMessage = 'Enter a title and category.';
      openSection = 'Details';
      return;
    }
    if (sources.some(({ url }) => url.trim() && !URL.canParse(url.trim()))) {
      cancel();
      validationMessage = 'Enter a valid URL for each source link.';
      openSection = 'Details';
      return;
    }
    validationMessage = '';
    isSubmitting = true;
    return async ({ result, update }) => {
      try {
        await update({ reset: false, navigate: false });
        if (result.type === 'success') openSection = undefined;
      } finally {
        isSubmitting = false;
      }
    };
  }}
  class="flex min-h-0 flex-1 flex-col gap-4"
>
  <input type="hidden" name="title" value={title} />
  <input type="hidden" name="category" value={normalizedCategorySlug} />
  <input type="hidden" name="sourcesJson" value={serializedSources} />

  {#if errorMessage && !openSection}
    <div role="alert" class="shrink-0 rounded-lg border border-brand-crimson/30 bg-brand-crimson-wash px-4 py-3 text-sm text-brand-crimson">
      {errorMessage}
    </div>
  {/if}

  <input type="hidden" name="body" value={body} />

  {#await import('#lib/components/MilkdownEditor.svelte')}
    <div class="min-h-[320px] rounded-xl border border-border-subtle bg-surface-card p-4 text-sm text-ink-secondary">
      Loading editor…
    </div>
  {:then { default: MilkdownEditor }}
    <MilkdownEditor resources={cardResources} ownerId={initial?.slug} value={initial?.body ?? ''}
      onReady={(markdown) => { body = markdown; initialEditorBody = markdown; }}
      onChange={(next) => { body = next; }} />
  {/await}
</form>

{#snippet sectionDialog(section: EditorSection, icon: string, content: Snippet)}
  <Dialog.Root open={openSection === section} onOpenChange={(open) => {
    if (open) openSection = section;
    else if (openSection === section) {
      openSection = undefined;
      validationMessage = '';
    }
  }}>
    <Dialog.Trigger type="button" class="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border-strong bg-surface-card px-4 py-2 text-sm font-semibold text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-crimson">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="size-4 shrink-0"><path d={icon} /></svg>
      {section}
    </Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay class="editor-section-overlay fixed inset-0 z-50 bg-black/50" />
      <Dialog.Content aria-describedby={undefined} class="editor-section-panel fixed left-1/2 top-1/2 z-50 max-h-[85dvh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-border-subtle bg-surface-card p-5 text-ink-primary shadow-xl">
        <Dialog.Title class="mb-4 font-heading text-lg font-bold">{section}</Dialog.Title>
        {#if validationMessage || errorMessage}
          <p role="alert" class="mb-3 text-sm text-brand-crimson">{validationMessage || errorMessage}</p>
        {/if}
        {@render content()}
        <div class="mt-5 flex justify-end">
          <Dialog.Close type="button" class="cursor-pointer rounded-lg border border-border-strong px-4 py-2 text-sm font-semibold hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-brand-crimson">Done</Dialog.Close>
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
{/snippet}

{#snippet editDetails()}
  <div class="grid gap-3.5">
    <label class="block text-sm">
      <span class="font-medium text-ink-primary">Title</span>
      <input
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
        <Button.Root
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
        </Button.Root>

        {#if categoryOpen && filteredCategories.length > 0}
          <ul
            id="article-category-listbox"
            role="listbox"
            class="geary-popover absolute left-0 right-0 top-full z-20 mt-1 max-h-56 overflow-y-auto rounded-lg border border-border-strong bg-canvas-paper py-1 shadow-lg [scrollbar-width:thin]"
          >
            {#each filteredCategories as cat, index (cat)}
              <li role="presentation">
                <Button.Root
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
                </Button.Root>
              </li>
            {/each}
          </ul>
        {/if}
      </div>
    </div>
    {@render editSources()}
  </div>
{/snippet}

{#snippet editSources()}
  <div class="space-y-3 border-t border-border-subtle pt-4">
    <h3 class="text-sm font-semibold">Sources</h3>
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
              <Button.Root
                type="button"
                onclick={() => removeSource(index)}
                aria-label={`Remove source ${index + 1}`}
                class="cursor-pointer text-xs font-medium text-brand-crimson hover:underline"
              >
                Remove
              </Button.Root>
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

    <Button.Root
      type="button"
      onclick={addSource}
      class="cursor-pointer rounded-lg border border-border-subtle bg-canvas-paper px-3 py-1.5 text-xs font-medium text-ink-primary hover:border-brand-crimson hover:text-brand-crimson"
    >
      + Add source
    </Button.Root>
  </div>
{/snippet}


<Dialog.Root bind:open={leaveDialogOpen}>
  <Dialog.Portal>
    <Dialog.Overlay class="geary-backdrop fixed inset-0 z-50 bg-black/50" />
    <Dialog.Content class="geary-popover fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border-subtle bg-surface-card p-6 text-ink-primary shadow-2xl">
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
        <Button.Root
          type="button"
          onclick={confirmLeave}
          class="cursor-pointer rounded-lg bg-brand-crimson-solid px-4 py-2 text-sm font-semibold text-white hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-crimson"
        >
          Discard
        </Button.Root>
      </div>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>


<style>
  @media (prefers-reduced-motion: no-preference) {
    :global(.editor-section-overlay[data-state='open']),
    :global(.editor-section-panel[data-state='open']) {
      animation: editor-section-fade 160ms ease-out;
    }
    :global(.editor-section-overlay[data-state='closed']),
    :global(.editor-section-panel[data-state='closed']) {
      animation: editor-section-fade 120ms ease-in reverse;
    }
  }
  @keyframes editor-section-fade {
    from { opacity: 0; }
    to { opacity: 1; }
  }
</style>

