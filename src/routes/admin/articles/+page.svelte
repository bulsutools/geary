<script lang="ts">
  import { page } from '$app/state';
  import { untrack } from 'svelte';
  import ManagementToolbar from '#lib/components/admin/ManagementToolbar.svelte';
  import ManagementTable from '#lib/components/admin/ManagementTable.svelte';
  import RowActions from '#lib/components/admin/RowActions.svelte';
  import FreshnessIndicator from '#lib/components/admin/FreshnessIndicator.svelte';
  import { control, primaryAction, secondaryAction, recordLink } from '#lib/components/admin/management-styles';
  import { enhance } from '$app/forms';
  import { Dialog, Popover } from 'bits-ui';
  import { CATEGORY_ICON_PATHS, CATEGORY_ICONS, type CategoryIcon } from '../../../data/categories';
  import { parseFreshnessFilter } from '#lib/freshness';
  import { FRESHNESS_FILTER_OPTIONS, freshnessSortValue, matchesFreshnessFilter } from '#lib/admin-freshness';
  import type { PageProps } from './$types';

  const { data, form }: PageProps = $props();
  let query = $state('');
  let categoryFilter = $state('all');
  let statusFilter = $state(untrack(() => parseFreshnessFilter(page.url.searchParams.get('freshness'))));
  let sortBy = $state<'title' | 'freshness' | 'updated'>('title');
  let sortDir = $state<'asc' | 'desc'>('asc');
  let pageIndex = $state(0);
  const filtersActive = $derived(Boolean(query.trim()) || categoryFilter !== 'all' || statusFilter !== 'all');
  const firstPage = () => (pageIndex = 0);

  function clearFilters() {
    query = '';
    categoryFilter = 'all';
    statusFilter = 'all';
    firstPage();
  }

  let categoriesModalOpen = $state(false);
  let categoryNotice = $state<string | null>(null);
  let categoryIconDrafts = $state<Record<string, CategoryIcon>>({});
  let openIconPicker = $state<string | null>(null);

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
      if (!matchesFreshnessFilter(a.freshness, statusFilter)) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.slug.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q)
      );
    });

    const dir = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      if (sortBy === 'freshness') {
        return (freshnessSortValue(a.freshness) - freshnessSortValue(b.freshness)) * dir || a.title.localeCompare(b.title);
      }
      if (sortBy === 'updated') {
        return a.updatedDate.localeCompare(b.updatedDate) * dir || a.title.localeCompare(b.title);
      }
      return a.title.localeCompare(b.title) * dir;
    });
  });
</script>

<div class="space-y-4">
  {#if form?.error}
    <p role="alert" class="rounded-lg border border-brand-crimson/30 bg-brand-crimson-wash px-4 py-3 text-sm text-brand-crimson">{form.error}</p>
  {/if}

  <ManagementToolbar bind:query searchLabel="Search student guides" onSearch={firstPage} onReset={filtersActive ? clearFilters : undefined}>
    {#snippet actions()}
      <button type="button" class={secondaryAction} onclick={() => {
        categoryNotice = null;
        categoriesModalOpen = true;
      }}>Edit categories</button>
      <a href="/admin/articles/new" class={primaryAction}>New article</a>
    {/snippet}

    {#snippet filters()}
      <select bind:value={categoryFilter} onchange={firstPage} aria-label="Filter by category" class={control}>
        <option value="all">All categories</option>
        {#each data.categories as cat (cat.slug)}
          <option value={cat.slug}>{cat.title}</option>
        {/each}
      </select>
      <select bind:value={statusFilter} onchange={firstPage} aria-label="Filter by freshness" class={control}>
        {#each FRESHNESS_FILTER_OPTIONS as option (option.value)}
          <option value={option.value}>{option.label}</option>
        {/each}
      </select>
      <select bind:value={sortBy} onchange={firstPage} aria-label="Sort articles by" class={control}>
        <option value="title">Sort: Title</option>
        <option value="freshness">Sort: Freshness</option>
        <option value="updated">Sort: Updated</option>
      </select>
      <button type="button" aria-label={sortDir === 'asc' ? 'Sort descending' : 'Sort ascending'}
        class="size-11 cursor-pointer rounded-lg border border-border-strong bg-surface-card text-ink-secondary hover:bg-surface-subtle"
        onclick={() => { sortDir = sortDir === 'asc' ? 'desc' : 'asc'; firstPage(); }}>
        {sortDir === 'asc' ? '↑' : '↓'}
      </button>
    {/snippet}
  </ManagementToolbar>

  <ManagementTable
    label="Student guides"
    rows={filtered}
    rowKey={(article) => article.slug}
    columns={['Title', 'Category', 'Freshness', 'Updated', { label: 'Actions', class: 'w-20 text-right' }]}
    empty="No student guides yet."
    noResults={filtersActive && data.articles.length > 0}
    bind:pageIndex
  >
    {#snippet cells(article)}
      {@const href = `/admin/articles/${article.slug}`}
      <td class="min-w-64">
        <a {href} class={recordLink}>{article.title}</a>
        <p class="mt-0.5 max-w-52 truncate text-xs text-ink-muted sm:max-w-80" title={`/guides/${article.slug}`}>/guides/{article.slug}</p>
      </td>
      <td class="text-ink-secondary">{article.category}</td>
      <td><FreshnessIndicator freshness={article.freshness} /></td>
      <td class="whitespace-nowrap text-ink-secondary">{article.updatedDate}</td>
      <td class="text-right">
        <RowActions label={article.title} editHref={href} action="?/delete" fields={{ slug: article.slug }} confirmation="Delete this student guide?" />
      </td>
    {/snippet}
  </ManagementTable>
</div>

<Dialog.Root bind:open={categoriesModalOpen}>
  <Dialog.Portal>
    <Dialog.Overlay class="fixed inset-0 z-50 bg-black/50" />
    <Dialog.Content class="fixed left-1/2 top-1/2 z-50 flex max-h-[85dvh] w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 flex-col rounded-2xl border border-border-subtle bg-surface-card p-6 text-ink-primary shadow-2xl">
      <div class="flex items-center justify-between gap-3">
        <Dialog.Title class="font-heading text-lg font-bold text-ink-primary">
          Edit Categories
        </Dialog.Title>
        <Dialog.Close type="button" aria-label="Close" class="cursor-pointer rounded-lg px-2 py-1 text-xs font-medium text-ink-muted hover:bg-surface-subtle hover:text-ink-primary">
          ✕
        </Dialog.Close>
      </div>

      {#if categoryNotice}
        <p class="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          {categoryNotice}
        </p>
      {/if}

      <div class="mt-4 min-h-0 flex-1 space-y-2.5 overflow-y-auto pr-1 [scrollbar-width:thin]">
        {#if data.categories.length === 0}
          <p class="py-6 text-center text-sm text-ink-muted">No categories yet.</p>
        {:else}
          <div class="grid grid-cols-[44px_minmax(0,1fr)_148px_60px] items-center gap-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            <span>Icon</span>
            <span>Category</span>
            <span>Default Freshness</span>
            <span class="text-right">Action</span>
          </div>
          {#each data.categories as cat (cat.slug)}
            {@const currentIcon = categoryIconDrafts[cat.slug] ?? cat.icon}
            <form
              method="POST"
              action="?/saveCategory"
              use:enhance={() => {
                return async ({ result, update }) => {
                  await update();
                  if (result.type === 'success') {
                    categoryNotice = `Saved category "${cat.slug}".`;
                  }
                };
              }}
              class="grid grid-cols-[44px_minmax(0,1fr)_148px_60px] items-center gap-2 rounded-xl border border-border-subtle bg-canvas-paper p-2.5"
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
                  aria-label={`Choose icon for ${cat.title}`}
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
                    <button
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
                    </button>
                  {/each}
                </Popover.Content>
              </Popover.Root>
              <input
                type="text"
                name="nextSlug"
                value={cat.slug}
                required
                aria-label={`Category slug for ${cat.title}`}
                class="h-9 min-w-0 w-full rounded-lg border border-border-strong bg-surface-card px-2.5 text-sm text-ink-primary"
              />
              <select
                name="defaultFreshnessMode"
                value={cat.defaultFreshnessMode}
                aria-label={`Default freshness type for ${cat.title}`}
                class="h-9 w-full rounded-lg border border-border-strong bg-surface-card px-2 text-xs text-ink-primary"
              >
                <option value="auto">Auto</option>
                <option value="time-sensitive">Time-sensitive</option>
                <option value="evergreen">Evergreen</option>
              </select>
              <button
                type="submit"
                class="h-9 cursor-pointer rounded-lg bg-brand-crimson-solid px-3 text-xs font-semibold text-white hover:opacity-95"
              >
                Save
              </button>
            </form>
          {/each}
        {/if}
      </div>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>
