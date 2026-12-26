<script lang="ts">
  import { enhance } from '$app/forms';
  import { Button, Dialog, Popover } from 'bits-ui';
  import { tick } from 'svelte';
  import { CATEGORY_ICON_PATHS, CATEGORY_ICONS, type CategoryIcon } from '../../../data/categories';

  type CategoryItem = {
    slug: string;
    title: string;
    icon: CategoryIcon;
    count?: number;
  };

  let {
    open = $bindable(false),
    categories,
    itemLabel = 'item',
    formatTitle = (_slug: string, rawTitle = '') => rawTitle,
    error = null,
  }: {
    open?: boolean;
    categories: readonly CategoryItem[];
    itemLabel?: string;
    formatTitle?: (slug: string, rawTitle?: string) => string;
    error?: string | null;
  } = $props();

  let notice = $state<string | null>(null);
  let inlineError = $state<string | null>(null);
  let addingCategory = $state(false);
  let submittingAdd = $state(false);
  let savingSlug = $state<string | null>(null);
  let newTitle = $state('');
  let newIcon = $state<CategoryIcon>('document');
  let newTitleInput = $state<HTMLInputElement | null>(null);
  let openIconPicker = $state<string | null>(null);
  let titleDrafts = $state<Record<string, string>>({});
  let iconDrafts = $state<Record<string, CategoryIcon>>({});

  $effect(() => {
    const nextTitles: Record<string, string> = {};
    const nextIcons: Record<string, CategoryIcon> = {};
    for (const cat of categories) {
      nextTitles[cat.slug] = formatTitle(cat.slug, cat.title);
      nextIcons[cat.slug] = cat.icon;
    }
    titleDrafts = nextTitles;
    iconDrafts = nextIcons;
  });

  $effect(() => {
    if (!open) {
      notice = null;
      inlineError = null;
      addingCategory = false;
      openIconPicker = null;
    }
  });

  $effect(() => {
    if (error && open) inlineError = error;
  });

  async function toggleAdd() {
    addingCategory = !addingCategory;
    inlineError = null;
    newTitle = '';
    newIcon = 'document';
    if (addingCategory) {
      await tick();
      newTitleInput?.focus();
    }
  }

  function countText(count: number): string {
    return `${count} ${count === 1 ? itemLabel : `${itemLabel}s`}`;
  }
</script>

<Dialog.Root bind:open>
  <Dialog.Portal>
    <Dialog.Overlay class="geary-backdrop fixed inset-0 z-50 bg-black/50" />
    <Dialog.Content class="geary-popover fixed left-1/2 top-1/2 z-50 flex max-h-[85dvh] w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 flex-col rounded-2xl border border-border-subtle bg-surface-card p-6 text-ink-primary shadow-2xl">
      <div class="flex items-center justify-between gap-3">
        <Dialog.Title class="font-heading text-lg font-bold text-ink-primary">
          Edit Categories
        </Dialog.Title>
        <div class="flex items-center gap-2">
          <Button.Root
            type="button"
            onclick={toggleAdd}
            class="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg border border-border-strong bg-surface-card px-3 text-xs font-semibold text-ink-primary hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-brand-crimson"
          >
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" class="size-3.5"><path d="M10 4v12M4 10h12" /></svg>
            Add category
          </Button.Root>
          <Dialog.Close type="button" aria-label="Close" class="flex size-9 cursor-pointer items-center justify-center rounded-lg text-sm text-ink-muted hover:bg-surface-subtle hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-crimson">
            ✕
          </Dialog.Close>
        </div>
      </div>

      {#if inlineError}
        <p role="alert" class="mt-3 rounded-lg border border-brand-crimson/30 bg-brand-crimson-wash px-3 py-2 text-xs font-medium text-brand-crimson">
          {inlineError}
        </p>
      {/if}

      {#if notice}
        <p role="status" class="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-700 [.dark_&]:text-emerald-300">
          {notice}
        </p>
      {/if}

      {#if addingCategory}
        <form
          method="POST"
          action="?/addCategory"
          use:enhance={() => {
            const submittedTitle = newTitle.trim();
            submittingAdd = true;
            inlineError = null;
            notice = null;
            return async ({ result, update }) => {
              await update({ reset: false });
              submittingAdd = false;
              if (result.type === 'success') {
                notice = `Added category "${formatTitle('', submittedTitle) || submittedTitle}".`;
                newTitle = '';
                newIcon = 'document';
                addingCategory = false;
              } else if (result.type === 'failure' && typeof result.data?.error === 'string') {
                inlineError = result.data.error;
              }
            };
          }}
          class="geary-disclosure mt-4 grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-2 rounded-xl border border-brand-crimson/40 bg-brand-crimson-wash/30 p-2.5"
          data-state="open"
        >
          <input type="hidden" name="icon" value={newIcon} />
          <Popover.Root
            open={openIconPicker === '__new__'}
            onOpenChange={(isOpen) => {
              openIconPicker = isOpen ? '__new__' : null;
            }}
          >
            <Popover.Trigger
              type="button"
              aria-label="Choose icon for new category"
              title={newIcon}
              class="flex size-9 cursor-pointer items-center justify-center rounded-lg border border-border-strong bg-brand-crimson-wash text-brand-crimson hover:border-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="size-4.5">
                <path d={CATEGORY_ICON_PATHS[newIcon]} />
              </svg>
            </Popover.Trigger>
            <Popover.Content
              align="start"
              sideOffset={6}
              class="geary-popover z-[60] grid w-52 grid-cols-5 gap-1.5 rounded-xl border border-border-subtle bg-surface-card p-2 shadow-xl"
            >
              {#each CATEGORY_ICONS as iconOption (iconOption)}
                <Button.Root
                  type="button"
                  title={iconOption}
                  aria-label={iconOption}
                  onclick={() => {
                    newIcon = iconOption;
                    openIconPicker = null;
                  }}
                  class={`flex size-9 cursor-pointer items-center justify-center rounded-lg border transition-colors ${
                    newIcon === iconOption
                      ? 'border-brand-crimson bg-brand-crimson-wash text-brand-crimson'
                      : 'border-transparent text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary'
                  }`}
                >
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="size-4.5">
                    <path d={CATEGORY_ICON_PATHS[iconOption]} />
                  </svg>
                </Button.Root>
              {/each}
            </Popover.Content>
          </Popover.Root>
          <input
            bind:this={newTitleInput}
            type="text"
            name="title"
            bind:value={newTitle}
            placeholder="New category name"
            required
            aria-label="New category name"
            class="h-9 min-w-0 w-full rounded-lg border border-border-strong bg-surface-card px-2.5 text-sm text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-crimson"
          />
          <Button.Root
            type="submit"
            disabled={submittingAdd || !newTitle.trim()}
            class="h-9 cursor-pointer rounded-lg bg-brand-crimson-solid px-3 text-xs font-semibold text-white hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submittingAdd ? 'Adding…' : 'Add'}
          </Button.Root>
        </form>
      {/if}

      <div class="mt-4 min-h-0 flex-1 space-y-2.5 overflow-y-auto pr-1 [scrollbar-width:thin]">
        {#if categories.length === 0}
          <p class="py-6 text-center text-sm text-ink-muted">No categories yet.</p>
        {:else}
          <div class="grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            <span>Icon</span>
            <span>Category</span>
            <span class="min-w-[60px] text-right">Action</span>
          </div>
          {#each categories as cat (cat.slug)}
            {@const savedTitle = formatTitle(cat.slug, cat.title)}
            {@const currentTitle = titleDrafts[cat.slug] ?? savedTitle}
            {@const currentIcon = iconDrafts[cat.slug] ?? cat.icon}
            {@const isDirty = currentTitle.trim() !== savedTitle || currentIcon !== cat.icon}
            {@const isSaving = savingSlug === cat.slug}
            <form
              method="POST"
              action="?/saveCategory"
              use:enhance={() => {
                const submittedTitle = currentTitle.trim();
                savingSlug = cat.slug;
                inlineError = null;
                notice = null;
                return async ({ result, update }) => {
                  await update({ reset: false });
                  savingSlug = null;
                  if (result.type === 'success') {
                    notice = `Saved category "${submittedTitle}".`;
                  } else if (result.type === 'failure' && typeof result.data?.error === 'string') {
                    inlineError = result.data.error;
                  }
                };
              }}
              class="grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-2 rounded-xl border border-border-subtle bg-canvas-paper p-2.5"
            >
              <input type="hidden" name="currentSlug" value={cat.slug} />
              <input type="hidden" name="icon" value={currentIcon} />
              <Popover.Root
                open={openIconPicker === cat.slug}
                onOpenChange={(isOpen) => {
                  openIconPicker = isOpen ? cat.slug : null;
                }}
              >
                <Popover.Trigger
                  type="button"
                  aria-label={`Choose icon for ${savedTitle}`}
                  title={currentIcon}
                  class="flex size-9 cursor-pointer items-center justify-center rounded-lg border border-border-strong bg-brand-crimson-wash text-brand-crimson hover:border-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson"
                >
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="size-4.5">
                    <path d={CATEGORY_ICON_PATHS[currentIcon]} />
                  </svg>
                </Popover.Trigger>
                <Popover.Content
                  align="start"
                  sideOffset={6}
                  class="geary-popover z-[60] grid w-52 grid-cols-5 gap-1.5 rounded-xl border border-border-subtle bg-surface-card p-2 shadow-xl"
                >
                  {#each CATEGORY_ICONS as iconOption (iconOption)}
                    <Button.Root
                      type="button"
                      title={iconOption}
                      aria-label={iconOption}
                      onclick={() => {
                        iconDrafts = { ...iconDrafts, [cat.slug]: iconOption };
                        openIconPicker = null;
                      }}
                      class={`flex size-9 cursor-pointer items-center justify-center rounded-lg border transition-colors ${
                        currentIcon === iconOption
                          ? 'border-brand-crimson bg-brand-crimson-wash text-brand-crimson'
                          : 'border-transparent text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary'
                      }`}
                    >
                      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="size-4.5">
                        <path d={CATEGORY_ICON_PATHS[iconOption]} />
                      </svg>
                    </Button.Root>
                  {/each}
                </Popover.Content>
              </Popover.Root>
              <div class="flex min-w-0 items-center gap-2">
                <input
                  type="text"
                  name="nextTitle"
                  value={currentTitle}
                  oninput={(event) => {
                    titleDrafts = { ...titleDrafts, [cat.slug]: event.currentTarget.value };
                  }}
                  required
                  aria-label={`Category name for ${savedTitle}`}
                  class="h-9 min-w-0 flex-1 rounded-lg border border-border-strong bg-surface-card px-2.5 text-sm text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-crimson"
                />
                {#if cat.count !== undefined}
                  <span class="hidden shrink-0 whitespace-nowrap rounded-md bg-surface-subtle px-2 py-1 text-xs tabular-nums text-ink-muted sm:inline-block">
                    {countText(cat.count)}
                  </span>
                {/if}
              </div>
              <Button.Root
                type="submit"
                disabled={!isDirty || isSaving || !currentTitle.trim()}
                class="h-9 min-w-[60px] cursor-pointer rounded-lg bg-brand-crimson-solid px-3 text-xs font-semibold text-white hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-45"
              >
                {isSaving ? 'Saving…' : 'Save'}
              </Button.Root>
            </form>
          {/each}
        {/if}
      </div>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>
