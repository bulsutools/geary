<script lang="ts">
  import AdminSelect from '#lib/components/admin/AdminSelect.svelte';
  import ManagementToolbar from '#lib/components/admin/ManagementToolbar.svelte';
  import ManagementTable from '#lib/components/admin/ManagementTable.svelte';
  import RowActions from '#lib/components/admin/RowActions.svelte';
  import { formatAdminDate, primaryAction, secondaryAction, recordLink } from '#lib/components/admin/management-styles';
  import { enhance } from '$app/forms';
  import { Button, Dialog, Popover } from 'bits-ui';
  import { CATEGORY_ICON_PATHS, CATEGORY_ICONS, formatCategoryTitle, type CategoryIcon } from '../../../data/categories';
  import type { PageProps } from './$types';

  const { data, form }: PageProps = $props();
  let query = $state('');
  let categoryFilter = $state('all');
  let pageIndex = $state(0);
  const filtersActive = $derived(Boolean(query.trim()) || categoryFilter !== 'all');
  const firstPage = () => (pageIndex = 0);

  function toTitleCase(value: string): string {
    return value
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  }

  function displayCategoryTitle(slug: string, rawTitle?: string): string {
    const base = rawTitle?.trim() || formatCategoryTitle(slug);
    return toTitleCase(base) || formatCategoryTitle(slug);
  }

  const categoryTitleBySlug = $derived(
    new Map(data.categories.map((cat) => [cat.slug, displayCategoryTitle(cat.slug, cat.title)])),
  );

  function clearFilters() {
    query = '';
    categoryFilter = 'all';
    firstPage();
  }

  let categoriesModalOpen = $state(false);
  let categoryNotice = $state<string | null>(null);
  let categoryIconDrafts = $state<Record<string, CategoryIcon>>({});
  let openIconPicker = $state<string | null>(null);
  let addingCategory = $state(false);
  let newCategoryTitle = $state('');
  let newCategoryIcon = $state<CategoryIcon>('document');

  $effect(() => {
    const next: Record<string, CategoryIcon> = {};
    for (const cat of data.categories) {
      next[cat.slug] = cat.icon;
    }
    categoryIconDrafts = next;
  });

  const filtered = $derived.by(() => {
    const q = query.trim().toLowerCase();
    const list = data.articles.filter((a) => {
      if (categoryFilter !== 'all' && a.category !== categoryFilter) return false;
      if (!q) return true;
      const catTitle = (categoryTitleBySlug.get(a.category) ?? formatCategoryTitle(a.category)).toLowerCase();
      return (
        a.title.toLowerCase().includes(q) ||
        a.slug.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        catTitle.includes(q)
      );
    });

    return [...list].sort((a, b) => a.title.localeCompare(b.title));
  });
</script>

<div class="space-y-4">
  {#if form?.error}
    <p role="alert" class="rounded-lg border border-brand-crimson/30 bg-brand-crimson-wash px-4 py-3 text-sm text-brand-crimson">{form.error}</p>
  {/if}

  <ManagementToolbar bind:query searchLabel="Search student guides" onSearch={firstPage} onReset={filtersActive ? clearFilters : undefined}>
    {#snippet actions()}
      <Button.Root type="button" class={secondaryAction} onclick={() => {
        categoryNotice = null;
        addingCategory = false;
        categoriesModalOpen = true;
      }}>Edit categories</Button.Root>
      <a href="/admin/articles/new" class={primaryAction}>New article</a>
    {/snippet}

    {#snippet filters()}
      <AdminSelect bind:value={categoryFilter} label="Filter by category" onChange={firstPage}
        options={{ all: 'All categories', ...Object.fromEntries(data.categories.map((cat) => [cat.slug, displayCategoryTitle(cat.slug, cat.title)])) }} />
    {/snippet}
  </ManagementToolbar>

  <ManagementTable
    label="Student guides"
    rows={filtered}
    rowKey={(article) => article.slug}
    columns={[
      { label: 'Title', sortBy: (article) => article.title },
      { label: 'Category', sortBy: (article) => categoryTitleBySlug.get(article.category) ?? formatCategoryTitle(article.category) },
      { label: 'Updated', sortBy: (article) => article.updatedDate },
      { label: 'Actions', class: 'w-20 text-right' },
    ]}
    empty="No student guides yet."
    noResults={filtersActive && data.articles.length > 0}
    initialSortColumn={0}
    initialSortDir="asc"
    bind:pageIndex
  >
    {#snippet cells(article)}
      {@const href = `/admin/articles/${article.slug}`}
      {@const categoryLabel = categoryTitleBySlug.get(article.category) ?? formatCategoryTitle(article.category)}
      <td class="min-w-64">
        <a {href} class={recordLink}>{article.title}</a>
      </td>
      <td class="text-ink-secondary">{categoryLabel}</td>
      <td class="whitespace-nowrap text-ink-secondary">
        <time datetime={article.updatedDate} title={article.updatedDate}>{formatAdminDate(article.updatedDate)}</time>
      </td>
      <td class="text-right">
        <RowActions label={article.title} editHref={href} action="?/delete" fields={{ slug: article.slug }} confirmation="Delete this student guide?" />
      </td>
    {/snippet}
  </ManagementTable>
</div>

<Dialog.Root bind:open={categoriesModalOpen}>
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
            onclick={() => {
              addingCategory = !addingCategory;
              newCategoryTitle = '';
              newCategoryIcon = 'document';
            }}
            class="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-border-strong bg-surface-card px-2.5 text-xs font-semibold text-ink-primary hover:bg-surface-subtle"
          >
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" class="size-3.5"><path d="M10 4v12M4 10h12" /></svg>
            Add category
          </Button.Root>
          <Dialog.Close type="button" aria-label="Close" class="cursor-pointer rounded-lg px-2 py-1 text-xs font-medium text-ink-muted hover:bg-surface-subtle hover:text-ink-primary">
            ✕
          </Dialog.Close>
        </div>
      </div>

      {#if categoryNotice}
        <p class="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          {categoryNotice}
        </p>
      {/if}

      {#if addingCategory}
        <form
          method="POST"
          action="?/addCategory"
          use:enhance={() => {
            return async ({ result, update }) => {
              await update();
              if (result.type === 'success') {
                categoryNotice = `Added category "${toTitleCase(newCategoryTitle)}".`;
                newCategoryTitle = '';
                newCategoryIcon = 'document';
                addingCategory = false;
              }
            };
          }}
          class="mt-4 grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-2 rounded-xl border border-brand-crimson/40 bg-brand-crimson-wash/30 p-2.5"
        >
          <input type="hidden" name="icon" value={newCategoryIcon} />
          <Popover.Root
            open={openIconPicker === '__new__'}
            onOpenChange={(open) => {
              openIconPicker = open ? '__new__' : null;
            }}
          >
            <Popover.Trigger
              type="button"
              aria-label="Choose icon for new category"
              title={newCategoryIcon}
              class="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-border-strong bg-brand-crimson-wash text-brand-crimson hover:border-brand-crimson"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-4.5 w-4.5">
                <path d={CATEGORY_ICON_PATHS[newCategoryIcon]} />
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
                    newCategoryIcon = iconOption;
                    openIconPicker = null;
                  }}
                  class={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition-colors ${
                    newCategoryIcon === iconOption
                      ? 'border-brand-crimson bg-brand-crimson-wash text-brand-crimson'
                      : 'border-transparent text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary'
                  }`}
                >
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-4.5 w-4.5">
                    <path d={CATEGORY_ICON_PATHS[iconOption]} />
                  </svg>
                </Button.Root>
              {/each}
            </Popover.Content>
          </Popover.Root>
          <input
            type="text"
            name="title"
            bind:value={newCategoryTitle}
            placeholder="New category name"
            required
            aria-label="New category name"
            class="h-9 min-w-0 w-full rounded-lg border border-border-strong bg-surface-card px-2.5 text-sm text-ink-primary"
          />
          <Button.Root
            type="submit"
            class="h-9 cursor-pointer rounded-lg bg-brand-crimson-solid px-3 text-xs font-semibold text-white hover:opacity-95"
          >
            Add
          </Button.Root>
        </form>
      {/if}

      <div class="mt-4 min-h-0 flex-1 space-y-2.5 overflow-y-auto pr-1 [scrollbar-width:thin]">
        {#if data.categories.length === 0}
          <p class="py-6 text-center text-sm text-ink-muted">No categories yet.</p>
        {:else}
          <div class="grid grid-cols-[44px_minmax(0,1fr)_60px] items-center gap-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            <span>Icon</span>
            <span>Category</span>
            <span class="text-right">Action</span>
          </div>
          {#each data.categories as cat (cat.slug)}
            {@const currentIcon = categoryIconDrafts[cat.slug] ?? cat.icon}
            {@const titleCaseName = displayCategoryTitle(cat.slug, cat.title)}
            <form
              method="POST"
              action="?/saveCategory"
              use:enhance={() => {
                return async ({ result, update }) => {
                  await update();
                  if (result.type === 'success') {
                    categoryNotice = `Saved category "${titleCaseName}".`;
                  }
                };
              }}
              class="grid grid-cols-[44px_minmax(0,1fr)_60px] items-center gap-2 rounded-xl border border-border-subtle bg-canvas-paper p-2.5"
            >
              <input type="hidden" name="currentSlug" value={cat.slug} />
              <input type="hidden" name="icon" value={currentIcon} />
              <Popover.Root
                open={openIconPicker === cat.slug}
                onOpenChange={(open) => {
                  openIconPicker = open ? cat.slug : null;
                }}
              >
                <Popover.Trigger
                  type="button"
                  aria-label={`Choose icon for ${titleCaseName}`}
                  title={currentIcon}
                  class="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-border-strong bg-brand-crimson-wash text-brand-crimson hover:border-brand-crimson"
                >
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-4.5 w-4.5">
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
                        categoryIconDrafts = { ...categoryIconDrafts, [cat.slug]: iconOption };
                        openIconPicker = null;
                      }}
                      class={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition-colors ${
                        currentIcon === iconOption
                          ? 'border-brand-crimson bg-brand-crimson-wash text-brand-crimson'
                          : 'border-transparent text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary'
                      }`}
                    >
                      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-4.5 w-4.5">
                        <path d={CATEGORY_ICON_PATHS[iconOption]} />
                      </svg>
                    </Button.Root>
                  {/each}
                </Popover.Content>
              </Popover.Root>
              <input
                type="text"
                name="nextTitle"
                value={titleCaseName}
                required
                aria-label={`Category name for ${titleCaseName}`}
                class="h-9 min-w-0 w-full rounded-lg border border-border-strong bg-surface-card px-2.5 text-sm text-ink-primary"
              />
              <Button.Root
                type="submit"
                class="h-9 cursor-pointer rounded-lg bg-brand-crimson-solid px-3 text-xs font-semibold text-white hover:opacity-95"
              >
                Save
              </Button.Root>
            </form>
          {/each}
        {/if}
      </div>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>
